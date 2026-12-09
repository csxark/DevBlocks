import {
  DEFAULT_COMPATIBILITY_ENV,
  type CompatibilityEnvironment,
} from "../compatibility/index.ts";
import { MAX_MANIFEST_BYTES, MAX_REGISTRY_INDEX_BYTES } from "../schemas/index.ts";
import type {
  CommunityArtifactManifest,
  RegistryIndex,
  RegistryIndexEntry,
  ValidationIssueDetail,
} from "../types/index.ts";
import {
  utf8ByteLength,
  validateManifestJson,
  validateRegistryIndex,
  validateRegistryUrl,
  validateSafeHttpsUrl,
} from "../validation/index.ts";

export interface CachedRegistryPayload<T> {
  url: string;
  data: T;
  rawText: string;
  fetchedAt: number;
  expiresAt: number;
}

export type RegistryFetchErrorCode =
  | "INVALID_URL"
  | "TIMEOUT"
  | "REDIRECT_BLOCKED"
  | "RESPONSE_TOO_LARGE"
  | "HTTP_ERROR"
  | "NETWORK_ERROR"
  | "VALIDATION_ERROR"
  | "HASH_MISMATCH";

export type RegistryClientResult<T> =
  | {
      ok: true;
      data: T;
      rawText: string;
      fromCache: boolean;
      stale: boolean;
      fetchedAt: number;
      warning?: string | undefined;
    }
  | {
      ok: false;
      code: RegistryFetchErrorCode;
      error: string;
      issues?: ValidationIssueDetail[] | undefined;
    };

export interface RegistryClientOptions {
  timeoutMs?: number | undefined;
  cacheTtlMs?: number | undefined;
  maxIndexBytes?: number | undefined;
  maxManifestBytes?: number | undefined;
  fetcher?: typeof fetch | undefined;
  env?: CompatibilityEnvironment | undefined;
}

/** Resolves a relative `manifestPath` against an HTTPS registry index URL, keeping the exact same origin. */
export function resolveManifestUrl(
  registryIndexUrl: string,
  manifestPath: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const indexCheck = validateRegistryUrl(registryIndexUrl);
  if (!indexCheck.ok) return indexCheck;
  if (manifestPath.startsWith("/") || manifestPath.includes("..") || manifestPath.includes("\\")) {
    return { ok: false, error: `Unsafe manifestPath "${manifestPath}".` };
  }
  let resolved: URL;
  try {
    resolved = new URL(manifestPath, indexCheck.url);
  } catch {
    return { ok: false, error: `Could not resolve manifestPath "${manifestPath}".` };
  }
  if (resolved.origin !== indexCheck.url.origin) {
    return { ok: false, error: "Manifest URL escaped the registry origin." };
  }
  const safeCheck = validateSafeHttpsUrl(resolved.toString(), "Manifest URL");
  if (!safeCheck.ok) return safeCheck;
  return { ok: true, url: resolved.toString() };
}

export class RegistryClient {
  private readonly timeoutMs: number;
  private readonly cacheTtlMs: number;
  private readonly maxIndexBytes: number;
  private readonly maxManifestBytes: number;
  private readonly fetcher: typeof fetch | undefined;
  private readonly env: CompatibilityEnvironment;

  private readonly indexCache = new Map<string, CachedRegistryPayload<RegistryIndex>>();
  private readonly manifestCache = new Map<
    string,
    CachedRegistryPayload<CommunityArtifactManifest>
  >();
  private readonly inFlight = new Map<string, Promise<RegistryClientResult<unknown>>>();

  constructor(opts: RegistryClientOptions = {}) {
    this.timeoutMs = opts.timeoutMs ?? 8_000;
    this.cacheTtlMs = opts.cacheTtlMs ?? 5 * 60_000;
    this.maxIndexBytes = opts.maxIndexBytes ?? MAX_REGISTRY_INDEX_BYTES;
    this.maxManifestBytes = opts.maxManifestBytes ?? MAX_MANIFEST_BYTES;
    this.fetcher = opts.fetcher;
    this.env = opts.env ?? DEFAULT_COMPATIBILITY_ENV;
  }

  getCachedIndex(
    url: string,
    now = Date.now(),
  ): { payload: CachedRegistryPayload<RegistryIndex>; stale: boolean } | null {
    const hit = this.indexCache.get(url);
    if (!hit) return null;
    return { payload: hit, stale: now > hit.expiresAt };
  }

  getCachedManifest(
    url: string,
    now = Date.now(),
  ): { payload: CachedRegistryPayload<CommunityArtifactManifest>; stale: boolean } | null {
    const hit = this.manifestCache.get(url);
    if (!hit) return null;
    return { payload: hit, stale: now > hit.expiresAt };
  }

  seedIndexCache(payload: CachedRegistryPayload<RegistryIndex>): void {
    this.indexCache.set(payload.url, payload);
  }

  seedManifestCache(payload: CachedRegistryPayload<CommunityArtifactManifest>): void {
    this.manifestCache.set(payload.url, payload);
  }

  invalidateCache(url?: string): void {
    if (url) {
      this.indexCache.delete(url);
      this.manifestCache.delete(url);
    } else {
      this.indexCache.clear();
      this.manifestCache.clear();
    }
  }

  private async fetchSafeText(
    url: string,
    maxBytes: number,
  ): Promise<
    { ok: true; text: string } | { ok: false; code: RegistryFetchErrorCode; error: string }
  > {
    const fetchFn = this.fetcher ?? globalThis.fetch;
    if (!fetchFn) {
      return {
        ok: false,
        code: "NETWORK_ERROR",
        error: "Fetch API is unavailable in this environment.",
      };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      // Security: never send credentials, cookies, or GitHub tokens; block HTTP redirects.
      const res = await fetchFn(url, {
        method: "GET",
        redirect: "error",
        credentials: "omit",
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (res.redirected || (res.status >= 300 && res.status < 400)) {
        return {
          ok: false,
          code: "REDIRECT_BLOCKED",
          error: `Redirects are blocked for registry requests (${res.status}).`,
        };
      }
      if (!res.ok) {
        return { ok: false, code: "HTTP_ERROR", error: `Registry returned HTTP ${res.status}.` };
      }
      const lenHeader = res.headers?.get?.("content-length");
      if (lenHeader) {
        const declared = Number(lenHeader);
        if (Number.isFinite(declared) && declared > maxBytes) {
          return {
            ok: false,
            code: "RESPONSE_TOO_LARGE",
            error: `Response Content-Length (${declared} bytes) exceeds limit (${maxBytes} bytes).`,
          };
        }
      }
      const text = await res.text();
      const actualBytes = utf8ByteLength(text);
      if (actualBytes > maxBytes) {
        return {
          ok: false,
          code: "RESPONSE_TOO_LARGE",
          error: `Response body (${actualBytes} bytes) exceeds limit (${maxBytes} bytes).`,
        };
      }
      return { ok: true, text };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (e instanceof Error && e.name === "AbortError") {
        return {
          ok: false,
          code: "TIMEOUT",
          error: `Registry request timed out after ${this.timeoutMs} ms.`,
        };
      }
      if (/redirect/i.test(msg)) {
        return {
          ok: false,
          code: "REDIRECT_BLOCKED",
          error: `Redirects are blocked for registry requests: ${msg}`,
        };
      }
      return { ok: false, code: "NETWORK_ERROR", error: `Network request failed: ${msg}` };
    } finally {
      clearTimeout(timer);
    }
  }

  async fetchIndex(
    registryUrl: string,
    opts: {
      refresh?: boolean | undefined;
      allowStaleOnError?: boolean | undefined;
      now?: number | undefined;
    } = {},
  ): Promise<RegistryClientResult<RegistryIndex>> {
    const urlCheck = validateRegistryUrl(registryUrl);
    if (!urlCheck.ok) {
      return { ok: false, code: "INVALID_URL", error: urlCheck.error };
    }
    const cleanUrl = urlCheck.url.toString();
    const now = opts.now ?? Date.now();
    const cached = this.indexCache.get(cleanUrl);
    if (!opts.refresh && cached && now <= cached.expiresAt) {
      return {
        ok: true,
        data: cached.data,
        rawText: cached.rawText,
        fromCache: true,
        stale: false,
        fetchedAt: cached.fetchedAt,
      };
    }

    const dedupKey = `index:${cleanUrl}`;
    const existing = this.inFlight.get(dedupKey);
    if (existing) return existing as Promise<RegistryClientResult<RegistryIndex>>;

    const run = (async (): Promise<RegistryClientResult<RegistryIndex>> => {
      const res = await this.fetchSafeText(cleanUrl, this.maxIndexBytes);
      if (!res.ok) {
        if (opts.allowStaleOnError !== false && cached) {
          return {
            ok: true,
            data: cached.data,
            rawText: cached.rawText,
            fromCache: true,
            stale: true,
            fetchedAt: cached.fetchedAt,
            warning: `Using stale cached registry index because refresh failed: ${res.error}`,
          };
        }
        return res;
      }

      const validated = validateRegistryIndex(res.text, this.env);
      if (!validated.valid || !validated.index) {
        return {
          ok: false,
          code: "VALIDATION_ERROR",
          error: validated.issues.map((i) => `${i.path}: ${i.message}`).join("; "),
          issues: validated.issues,
        };
      }

      const payload: CachedRegistryPayload<RegistryIndex> = {
        url: cleanUrl,
        data: validated.index,
        rawText: res.text,
        fetchedAt: now,
        expiresAt: now + this.cacheTtlMs,
      };
      this.indexCache.set(cleanUrl, payload);
      return {
        ok: true,
        data: validated.index,
        rawText: res.text,
        fromCache: false,
        stale: false,
        fetchedAt: now,
      };
    })();

    this.inFlight.set(dedupKey, run as Promise<RegistryClientResult<unknown>>);
    try {
      return await run;
    } finally {
      this.inFlight.delete(dedupKey);
    }
  }

  async fetchManifest(
    registryIndexUrl: string,
    entry: RegistryIndexEntry,
    opts: {
      refresh?: boolean | undefined;
      allowStaleOnError?: boolean | undefined;
      now?: number | undefined;
    } = {},
  ): Promise<RegistryClientResult<CommunityArtifactManifest>> {
    const resolved = resolveManifestUrl(registryIndexUrl, entry.manifestPath);
    if (!resolved.ok) {
      return { ok: false, code: "INVALID_URL", error: resolved.error };
    }
    const manifestUrl = resolved.url;
    const now = opts.now ?? Date.now();
    const cached = this.manifestCache.get(manifestUrl);
    if (!opts.refresh && cached && now <= cached.expiresAt) {
      return {
        ok: true,
        data: cached.data,
        rawText: cached.rawText,
        fromCache: true,
        stale: false,
        fetchedAt: cached.fetchedAt,
      };
    }

    const dedupKey = `manifest:${manifestUrl}:${entry.sha256}`;
    const existing = this.inFlight.get(dedupKey);
    if (existing) return existing as Promise<RegistryClientResult<CommunityArtifactManifest>>;

    const run = (async (): Promise<RegistryClientResult<CommunityArtifactManifest>> => {
      const res = await this.fetchSafeText(manifestUrl, this.maxManifestBytes);
      if (!res.ok) {
        if (opts.allowStaleOnError !== false && cached) {
          return {
            ok: true,
            data: cached.data,
            rawText: cached.rawText,
            fromCache: true,
            stale: true,
            fetchedAt: cached.fetchedAt,
            warning: `Using stale cached manifest because fetch failed: ${res.error}`,
          };
        }
        return res;
      }

      const validated = validateManifestJson(res.text, {
        expectedSha256: entry.sha256,
        env: this.env,
      });
      if (!validated.valid || !validated.manifest) {
        const hasHashErr = validated.issues.some(
          (i) => i.code === "HASH_MISMATCH" || i.code === "MALFORMED_HASH",
        );
        return {
          ok: false,
          code: hasHashErr ? "HASH_MISMATCH" : "VALIDATION_ERROR",
          error: validated.issues.map((i) => `${i.path}: ${i.message}`).join("; "),
          issues: validated.issues,
        };
      }

      if (validated.manifest.id !== entry.id || validated.manifest.version !== entry.version) {
        return {
          ok: false,
          code: "VALIDATION_ERROR",
          error: `Fetched manifest (${validated.manifest.id} v${validated.manifest.version}) does not match index entry (${entry.id} v${entry.version}).`,
        };
      }

      const payload: CachedRegistryPayload<CommunityArtifactManifest> = {
        url: manifestUrl,
        data: validated.manifest,
        rawText: res.text,
        fetchedAt: now,
        expiresAt: now + this.cacheTtlMs,
      };
      this.manifestCache.set(manifestUrl, payload);
      return {
        ok: true,
        data: validated.manifest,
        rawText: res.text,
        fromCache: false,
        stale: false,
        fetchedAt: now,
      };
    })();

    this.inFlight.set(dedupKey, run as Promise<RegistryClientResult<unknown>>);
    try {
      return await run;
    } finally {
      this.inFlight.delete(dedupKey);
    }
  }
}
