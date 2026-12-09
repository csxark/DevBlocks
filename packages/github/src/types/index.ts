import type { ContributionCalendarSnapshot } from "@devblocks/core";

export type GithubContributionCalendar = ContributionCalendarSnapshot;

export type GithubContributionRateLimit = {
  limit?: number | undefined;
  remaining?: number | undefined;
  resetAt?: string | undefined;
  cost?: number | undefined;
};

export type GithubContributionResult = {
  calendar: GithubContributionCalendar;
  rateLimit: GithubContributionRateLimit;
};

export type GithubProfile = {
  username: string;
  userId: number;
  displayName?: string | undefined;
  bio?: string | undefined;
  avatarUrl?: string | undefined;
  profileUrl: string;
  blogUrl?: string | undefined;
  company?: string | undefined;
  location?: string | undefined;
  followers?: number | undefined;
  following?: number | undefined;
  publicRepositories?: number | undefined;
  publicGists?: number | undefined;
  createdAt?: string | undefined;
  updatedAt?: string | undefined;
};

export type GithubRepository = {
  id: number;
  name: string;
  fullName: string;
  description?: string | undefined;
  url: string;
  homepageUrl?: string | undefined;
  language?: string | undefined;
  stars?: number | undefined;
  forks?: number | undefined;
  openIssues?: number | undefined;
  createdAt?: string | undefined;
  updatedAt?: string | undefined;
  pushedAt?: string | undefined;
  topics: string[];
  archived: boolean;
  fork: boolean;
};

export type GithubEvent = {
  id: string;
  type: string;
  createdAt: string;
  repository?: string | undefined;
  repositoryUrl?: string | undefined;
};

export type GithubRateLimit = {
  limit?: number | undefined;
  remaining?: number | undefined;
  resetAt?: string | undefined;
  retryAfterSeconds?: number | undefined;
};

export type GithubRateLimitOverview = {
  core: GithubRateLimit;
  graphql?: GithubRateLimit | undefined;
};

export type GithubCacheStatus = "fresh" | "stale";

export type GithubProviderResult<T> = {
  data: T;
  fetchedAt: string;
  cache: GithubCacheStatus;
  rateLimit: GithubRateLimit;
};

export type RepositoryOptions = {
  perPage?: number | undefined;
  maxResults?: number | undefined;
  page?: number | undefined;
  ownership?: "owner" | "member" | "all" | undefined;
  sort?: "updated" | "pushed" | undefined;
  direction?: "asc" | "desc" | undefined;
  forks?: boolean | undefined;
  signal?: AbortSignal | undefined;
};

export type CacheEntry = {
  value: unknown;
  storedAt: number;
  etag?: string | undefined;
  lastModified?: string | undefined;
  next?: string | undefined;
};

export type GithubProviderOptions = {
  fetch?: typeof fetch | undefined;
  baseUrl?: string | undefined;
  apiVersion?: string | undefined;
  ttlMs?: number | undefined;
  staleMs?: number | undefined;
  timeoutMs?: number | undefined;
  maxResponseBytes?: number | undefined;
  now?: (() => number) | undefined;
  cache?: Map<string, CacheEntry> | undefined;
  sleep?: ((ms: number) => Promise<void>) | undefined;
  maxRateLimitRetries?: number | undefined;
  maxRetryDelayMs?: number | undefined;
};

export type GithubProvider = {
  getUserProfile(
    username: string,
    options?: { refresh?: boolean | undefined; signal?: AbortSignal | undefined },
  ): Promise<GithubProviderResult<GithubProfile>>;
  getRepositories(
    username: string,
    options?: RepositoryOptions & { refresh?: boolean | undefined },
  ): Promise<GithubProviderResult<GithubRepository[]>>;
  getRepository(
    owner: string,
    name: string,
    options?: { refresh?: boolean | undefined; signal?: AbortSignal | undefined },
  ): Promise<GithubProviderResult<GithubRepository>>;
  getRecentPublicActivity(
    username: string,
    options?: {
      perPage?: number | undefined;
      refresh?: boolean | undefined;
      signal?: AbortSignal | undefined;
    },
  ): Promise<GithubProviderResult<GithubEvent[]>>;
  fetchRateLimit(options?: {
    refresh?: boolean | undefined;
    signal?: AbortSignal | undefined;
  }): Promise<GithubProviderResult<GithubRateLimitOverview>>;
  getRateLimitStatus(): GithubRateLimit;
  clearCache(): void;
};

export type DataSource =
  "manual" | "github" | "local-snapshot" | "sample" | "community" | "default";

export type Provenance<T> = {
  value: T;
  source: DataSource;
  fetchedAt?: string | undefined;
  status: "fresh" | "stale" | "missing" | "error" | "sample";
};

export const PROFILE_SOURCE_FIELDS = [
  "displayName",
  "bio",
  "githubUrl",
  "blogUrl",
  "avatarUrl",
  "followers",
  "following",
  "publicRepositories",
  "publicGists",
  "skills",
  "projects",
] as const;

export type FieldSourceSelection = Partial<
  Record<(typeof PROFILE_SOURCE_FIELDS)[number], "manual" | "github" | "local-snapshot" | "default">
>;

/** GraphQL contribution data is separate from the delayed REST events provider. */
export type ContributionCalendarProvider = {
  getContributionCalendar(
    username: string,
    options?: {
      from?: string | undefined;
      to?: string | undefined;
      signal?: AbortSignal | undefined;
    },
  ): Promise<GithubContributionResult>;
};
