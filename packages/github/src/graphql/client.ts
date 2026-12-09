import type { z } from "zod";
import { GithubContributionError } from "../client/errors.ts";
import {
  DEFAULT_GITHUB_TIMEOUT_MS,
  DEFAULT_MAX_RESPONSE_BYTES,
  fetchWithTimeout,
  readBoundedText,
} from "../client/fetch-client.ts";
import { GITHUB_GRAPHQL_ENDPOINT, buildGithubHeaders } from "../client/headers.ts";
import { parseGraphqlRateLimitHeaders } from "../client/rate-limit.ts";
import type { GithubContributionRateLimit } from "../types/index.ts";

export type GithubGraphqlClientOptions = {
  token: string;
  fetch?: typeof fetch | undefined;
  endpoint?: string | undefined;
  apiVersion?: string | undefined;
  timeoutMs?: number | undefined;
  maxResponseBytes?: number | undefined;
};

export async function executeGithubGraphql<T>(
  options: GithubGraphqlClientOptions,
  query: string,
  variables: Record<string, unknown>,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
): Promise<{ payload: T; rateLimit: GithubContributionRateLimit; status: number }> {
  const fetcher = options.fetch ?? fetch;
  const endpoint = options.endpoint ?? GITHUB_GRAPHQL_ENDPOINT;
  const timeoutMs = options.timeoutMs ?? DEFAULT_GITHUB_TIMEOUT_MS;
  const maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;

  let response: Response;
  try {
    response = await fetchWithTimeout(
      fetcher,
      endpoint,
      {
        method: "POST",
        headers: buildGithubHeaders({
          apiVersion: options.apiVersion,
          token: options.token,
          contentType: "application/json",
        }),
        body: JSON.stringify({ query, variables }),
      },
      timeoutMs,
      signal,
    );
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new GithubContributionError("GitHub GraphQL request timed out or was aborted.");
    }
    throw new GithubContributionError("Could not reach the GitHub GraphQL API.");
  }

  const rateLimit = parseGraphqlRateLimitHeaders(response.headers);
  if (!response.ok) {
    const retryAfter = response.headers.get("retry-after");
    throw new GithubContributionError(
      `GitHub GraphQL request failed (${response.status})${
        retryAfter ? `; retry after ${retryAfter} seconds` : ""
      }.`,
      response.status,
      rateLimit,
    );
  }

  const rawText = await readBoundedText(
    response,
    maxResponseBytes,
    () =>
      new GithubContributionError(
        "GitHub GraphQL response exceeded the maximum allowed size.",
        response.status,
        rateLimit,
      ),
  );

  let raw: unknown;
  try {
    raw = JSON.parse(rawText);
  } catch {
    throw new GithubContributionError(
      "GitHub returned malformed GraphQL JSON.",
      response.status,
      rateLimit,
    );
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new GithubContributionError(
      "GitHub returned an unexpected contribution response.",
      response.status,
      rateLimit,
    );
  }

  return { payload: parsed.data, rateLimit, status: response.status };
}
