import type { z } from "zod";
import {
  GITHUB_CACHE_STALE_MS,
  GITHUB_CACHE_TTL_MS,
  createCacheStore,
  parsePaginationLinks,
} from "../cache/index.ts";
import type {
  CacheEntry,
  GithubProviderOptions,
  GithubProviderResult,
  GithubRateLimit,
} from "../types/index.ts";
import { GithubApiError } from "./errors.ts";
import { GITHUB_API_BASE, GITHUB_API_VERSION, buildGithubHeaders } from "./headers.ts";
import { parseRateLimitHeaders } from "./rate-limit.ts";

export const DEFAULT_GITHUB_TIMEOUT_MS = 15_000;
export const DEFAULT_MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

export async function readBoundedText(
  response: Response,
  maxBytes: number,
  onLimit: () => Error,
): Promise<string> {
  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw onLimit();
    }
  }

  if (response.body && typeof response.body.getReader === "function") {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let received = 0;
    const chunks: string[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw onLimit();
      }
      chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
    return chunks.join("");
  }

  const text = await response.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw onLimit();
  }
  return text;
}

export async function fetchWithTimeout(
  fetcher: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const onAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onAbort, { once: true });
    }
  }
  const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
  try {
    return await fetcher(url, { ...init, signal: controller.signal });
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener("abort", onAbort);
  }
}

export type GithubFetchClient = {
  request<T>(
    path: string,
    schema: z.ZodType<T>,
    options?: { refresh?: boolean | undefined; signal?: AbortSignal | undefined },
  ): Promise<GithubProviderResult<T>>;
  getCachedEntry(key: string): CacheEntry | undefined;
  getRateLimit(): GithubRateLimit;
  setRateLimit(rateLimit: GithubRateLimit): void;
  clearCache(): void;
};

export function createGithubFetchClient(options: GithubProviderOptions = {}): GithubFetchClient {
  const fetcher = options.fetch ?? fetch;
  const baseUrl = (options.baseUrl ?? GITHUB_API_BASE).replace(/\/$/, "");
  const apiVersion = options.apiVersion ?? GITHUB_API_VERSION;
  const ttl = options.ttlMs ?? GITHUB_CACHE_TTL_MS;
  const stale = options.staleMs ?? GITHUB_CACHE_STALE_MS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_GITHUB_TIMEOUT_MS;
  const maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
  const now = options.now ?? Date.now;
  const sleep =
    options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const requestedRetries = options.maxRateLimitRetries ?? 1;
  const maxRateLimitRetries = Number.isFinite(requestedRetries)
    ? Math.max(0, Math.min(2, Math.floor(requestedRetries)))
    : 1;
  const requestedMaxDelay = options.maxRetryDelayMs ?? 5_000;
  const maxRetryDelayMs = Number.isFinite(requestedMaxDelay)
    ? Math.max(0, requestedMaxDelay)
    : 5_000;
  const cache = createCacheStore(options.cache);
  const pending = new Map<string, Promise<GithubProviderResult<unknown>>>();
  let cacheGeneration = 0;
  let rateLimit: GithubRateLimit = {};

  const perform = async <T>(
    path: string,
    schema: z.ZodType<T>,
    key: string,
    cached?: CacheEntry,
    signal?: AbortSignal,
  ): Promise<GithubProviderResult<T>> => {
    const running = pending.get(key);
    if (running) return running as Promise<GithubProviderResult<T>>;

    const generation = cacheGeneration;
    const task = (async (): Promise<GithubProviderResult<T>> => {
      const headers = buildGithubHeaders({
        apiVersion,
        etag: cached?.etag,
        lastModified: cached?.lastModified,
      });

      let response: Response;
      try {
        let retries = 0;
        while (true) {
          response = await fetchWithTimeout(
            fetcher,
            `${baseUrl}${path}`,
            { headers },
            timeoutMs,
            signal,
          );
          const h = response.headers;
          const remaining = h.get("x-ratelimit-remaining");
          const retryAfter = h.get("retry-after");
          const reset = h.get("x-ratelimit-reset");
          const errorBody = response.status === 403 ? await response.clone().text() : "";
          const isSecondaryRateLimited = /secondary rate limit|abuse detection/i.test(errorBody);
          const isRateLimited =
            response.status === 429 ||
            (response.status === 403 &&
              (retryAfter !== null || remaining === "0" || isSecondaryRateLimited));
          if (!isRateLimited || retries >= maxRateLimitRetries) break;
          const baseDelay = 1000 * 2 ** retries;
          const retryAfterMs =
            retryAfter !== null && Number.isFinite(Number(retryAfter))
              ? Number(retryAfter) * 1000
              : 0;
          const resetDelayMs =
            remaining === "0" && reset !== null && Number.isFinite(Number(reset))
              ? Math.max(0, Number(reset) * 1000 - now())
              : 0;
          const secondaryRateLimitDelay =
            response.status === 403 && retryAfter === null && remaining !== "0" ? 60_000 : 0;
          const waitMs = Math.max(baseDelay, retryAfterMs, resetDelayMs, secondaryRateLimitDelay);
          if (waitMs > maxRetryDelayMs) break;
          await sleep(waitMs);
          retries++;
        }
      } catch (err) {
        if (cached && now() - cached.storedAt < stale) {
          return {
            data: cached.value as T,
            fetchedAt: new Date(cached.storedAt).toISOString(),
            cache: "stale",
            rateLimit,
          };
        }
        if (err instanceof Error && err.name === "AbortError") {
          throw new GithubApiError("GitHub API request timed out or was aborted.");
        }
        throw new GithubApiError("Could not reach the GitHub API.");
      }

      rateLimit = parseRateLimitHeaders(response.headers);

      if (response.status === 304 && cached) {
        const entry = { ...cached, storedAt: now() };
        if (generation === cacheGeneration) cache.set(key, entry);
        return {
          data: cached.value as T,
          fetchedAt: new Date(entry.storedAt).toISOString(),
          cache: "fresh",
          rateLimit,
        };
      }

      if (!response.ok) {
        const msg =
          response.status === 404
            ? "GitHub user or repository was not found."
            : response.status === 403 || response.status === 429
              ? `GitHub rate limit or access restriction (${response.status}).${rateLimit.resetAt ? ` Try again after ${rateLimit.resetAt}.` : ""}`
              : `GitHub API request failed (${response.status}).`;
        if (cached && now() - cached.storedAt < stale) {
          return {
            data: cached.value as T,
            fetchedAt: new Date(cached.storedAt).toISOString(),
            cache: "stale",
            rateLimit,
          };
        }
        throw new GithubApiError(msg, response.status, rateLimit);
      }

      const rawText = await readBoundedText(
        response,
        maxResponseBytes,
        () =>
          new GithubApiError(
            "GitHub API response exceeded the maximum allowed size.",
            response.status,
            rateLimit,
          ),
      );

      let raw: unknown;
      try {
        raw = JSON.parse(rawText);
      } catch {
        throw new GithubApiError("GitHub returned malformed JSON.", response.status, rateLimit);
      }

      const parsed = schema.safeParse(raw);
      if (!parsed.success) {
        throw new GithubApiError(
          "GitHub returned data in an unexpected format.",
          response.status,
          rateLimit,
        );
      }

      const links = parsePaginationLinks(response.headers.get("link"), baseUrl);
      const entry: CacheEntry = {
        value: parsed.data,
        storedAt: now(),
        ...(response.headers.get("etag") ? { etag: response.headers.get("etag")! } : {}),
        ...(response.headers.get("last-modified")
          ? { lastModified: response.headers.get("last-modified")! }
          : {}),
        ...(links["next"] ? { next: links["next"] } : {}),
      };
      if (generation === cacheGeneration) cache.set(key, entry);

      return {
        data: parsed.data,
        fetchedAt: new Date(entry.storedAt).toISOString(),
        cache: "fresh",
        rateLimit,
      };
    })();

    pending.set(key, task as Promise<GithubProviderResult<unknown>>);
    try {
      return await task;
    } finally {
      if (pending.get(key) === task) pending.delete(key);
    }
  };

  return {
    async request<T>(
      path: string,
      schema: z.ZodType<T>,
      reqOpts: { refresh?: boolean | undefined; signal?: AbortSignal | undefined } = {},
    ): Promise<GithubProviderResult<T>> {
      const key = path;
      const cached = cache.get(key);
      const age = cached ? now() - cached.storedAt : Infinity;
      if (!reqOpts.refresh && cached && age < ttl) {
        return {
          data: cached.value as T,
          fetchedAt: new Date(cached.storedAt).toISOString(),
          cache: "fresh",
          rateLimit,
        };
      }
      if (!reqOpts.refresh && cached && age < stale) {
        void perform(path, schema, key, cached, reqOpts.signal).catch(() => undefined);
        return {
          data: cached.value as T,
          fetchedAt: new Date(cached.storedAt).toISOString(),
          cache: "stale",
          rateLimit,
        };
      }
      return perform(path, schema, key, cached, reqOpts.signal);
    },
    getCachedEntry(key: string) {
      return cache.get(key);
    },
    getRateLimit() {
      return rateLimit;
    },
    setRateLimit(next: GithubRateLimit) {
      rateLimit = next;
    },
    clearCache() {
      cacheGeneration++;
      cache.clear();
      pending.clear();
    },
  };
}
