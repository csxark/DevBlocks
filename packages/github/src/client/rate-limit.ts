import type { GithubContributionRateLimit, GithubRateLimit } from "../types/index.ts";

function headerNumber(headers: Headers, name: string): number | undefined {
  const value = headers.get(name);
  return value !== null && value !== "" && Number.isFinite(Number(value))
    ? Number(value)
    : undefined;
}

export function parseRateLimitHeaders(headers: Headers): GithubRateLimit {
  const limit = headerNumber(headers, "x-ratelimit-limit");
  const remaining = headerNumber(headers, "x-ratelimit-remaining");
  const reset = headerNumber(headers, "x-ratelimit-reset");
  const retryAfterSeconds = headerNumber(headers, "retry-after");
  const resetTime = reset === undefined ? undefined : new Date(reset * 1000);
  const resetAt =
    resetTime && Number.isFinite(resetTime.getTime()) ? resetTime.toISOString() : undefined;

  return {
    ...(limit !== undefined ? { limit } : {}),
    ...(remaining !== undefined ? { remaining } : {}),
    ...(resetAt !== undefined ? { resetAt } : {}),
    ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
  };
}

export function parseGraphqlRateLimitHeaders(headers: Headers): GithubContributionRateLimit {
  const base = parseRateLimitHeaders(headers);
  const cost = headerNumber(headers, "x-ratelimit-cost");
  return {
    ...(base.limit !== undefined ? { limit: base.limit } : {}),
    ...(base.remaining !== undefined ? { remaining: base.remaining } : {}),
    ...(base.resetAt !== undefined ? { resetAt: base.resetAt } : {}),
    ...(cost !== undefined ? { cost } : {}),
  };
}
