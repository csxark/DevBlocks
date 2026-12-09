import type { GithubFetchClient } from "../client/fetch-client.ts";
import { normalizeRateLimitOverview } from "../normalization/index.ts";
import { githubRateLimitResponseSchema } from "../schemas/index.ts";
import type { GithubProviderResult, GithubRateLimitOverview } from "../types/index.ts";

export async function fetchRateLimit(
  client: GithubFetchClient,
  options: { refresh?: boolean | undefined; signal?: AbortSignal | undefined } = {},
): Promise<GithubProviderResult<GithubRateLimitOverview>> {
  const result = await client.request("/rate_limit", githubRateLimitResponseSchema, options);
  const overview = normalizeRateLimitOverview(result.data);
  client.setRateLimit(overview.core);
  return { ...result, data: overview };
}
