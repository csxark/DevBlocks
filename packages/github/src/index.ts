import { createGithubFetchClient } from "./client/fetch-client.ts";
import { getRecentPublicActivity } from "./rest/activity.ts";
import { fetchRateLimit } from "./rest/rate-limit.ts";
import { getRepositories, getRepository } from "./rest/repositories.ts";
import { getUserProfile } from "./rest/users.ts";
import type { GithubProvider, GithubProviderOptions } from "./types/index.ts";

export {
  createGithubGraphqlContributionProvider,
  GITHUB_CONTRIBUTION_CACHE_STALE_MS,
  GITHUB_CONTRIBUTION_CACHE_TTL_MS,
  GithubContributionError,
  githubContributionCalendarSchema,
} from "./contributions.ts";
export type { GithubContributionProviderOptions } from "./contributions.ts";

export {
  GITHUB_ACCEPT_HEADER,
  GITHUB_API_BASE,
  GITHUB_API_VERSION,
  GITHUB_GRAPHQL_ENDPOINT,
  buildGithubHeaders,
} from "./client/headers.ts";
export { GithubApiError } from "./client/errors.ts";
export {
  DEFAULT_GITHUB_TIMEOUT_MS,
  DEFAULT_MAX_RESPONSE_BYTES,
  createGithubFetchClient,
} from "./client/fetch-client.ts";
export type { GithubFetchClient } from "./client/fetch-client.ts";
export { GITHUB_CACHE_STALE_MS, GITHUB_CACHE_TTL_MS } from "./cache/index.ts";
export {
  fieldSourceSelectionSchema,
  githubEventSchema,
  githubRateLimitResponseSchema,
  githubRepositorySchema,
  githubSnapshotSchema,
  githubUserSchema,
} from "./schemas/index.ts";
export type { GithubSnapshot } from "./schemas/index.ts";
export { makeGithubSnapshot, mergeGithubProfile } from "./normalization/index.ts";
export {
  PROFILE_SOURCE_FIELDS,
  type CacheEntry,
  type ContributionCalendarProvider,
  type DataSource,
  type FieldSourceSelection,
  type GithubCacheStatus,
  type GithubContributionCalendar,
  type GithubContributionRateLimit,
  type GithubContributionResult,
  type GithubEvent,
  type GithubProfile,
  type GithubProvider,
  type GithubProviderOptions,
  type GithubProviderResult,
  type GithubRateLimit,
  type GithubRateLimitOverview,
  type GithubRepository,
  type Provenance,
  type RepositoryOptions,
} from "./types/index.ts";

export function createGithubRestProvider(options: GithubProviderOptions = {}): GithubProvider {
  const client = createGithubFetchClient(options);
  const now = options.now ?? Date.now;

  return {
    getUserProfile(username, opts = {}) {
      return getUserProfile(client, username, opts);
    },
    getRepositories(username, opts = {}) {
      return getRepositories(client, username, opts, now);
    },
    getRepository(owner, name, opts = {}) {
      return getRepository(client, owner, name, opts);
    },
    getRecentPublicActivity(username, opts = {}) {
      return getRecentPublicActivity(client, username, opts);
    },
    fetchRateLimit(opts = {}) {
      return fetchRateLimit(client, opts);
    },
    getRateLimitStatus() {
      return client.getRateLimit();
    },
    clearCache() {
      client.clearCache();
    },
  };
}
