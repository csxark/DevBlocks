import { z } from "zod";
import {
  githubContributionCalendarSchema,
  type GithubContributionCalendar,
  type GithubContributionResult,
} from "./contributions.ts";

export {
  createGithubGraphqlContributionProvider,
  GITHUB_CONTRIBUTION_CACHE_STALE_MS,
  GITHUB_CONTRIBUTION_CACHE_TTL_MS,
  GithubContributionError,
  githubContributionCalendarSchema,
} from "./contributions.ts";
export type {
  GithubContributionCalendar,
  GithubContributionRateLimit,
  GithubContributionResult,
} from "./contributions.ts";

export const GITHUB_API_VERSION = "2022-11-28";
export const GITHUB_API_BASE = "https://api.github.com";
export const GITHUB_CACHE_TTL_MS = 15 * 60_000;
export const GITHUB_CACHE_STALE_MS = 24 * 60 * 60_000;
const usernameSchema = z
  .string()
  .min(1)
  .max(39)
  .regex(
    /^(?:[a-zA-Z0-9]|[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,37}[a-zA-Z0-9])$/,
    "Enter a valid GitHub username.",
  );
const clean = (v: string | null | undefined) => v?.trim() || undefined;
const safeWebUrl = (value: string | null | undefined) => {
  const trimmed = clean(value);
  if (!trimmed) return undefined;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
};
const safeAvatarUrl = (value: string | null | undefined) => {
  const trimmed = clean(value);
  if (!trimmed) return undefined;
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" && url.hostname === "avatars.githubusercontent.com"
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
};

export const githubUserSchema = z
  .object({
    login: z.string().min(1).max(39),
    id: z.number().int().nonnegative(),
    name: z.string().nullable().optional(),
    bio: z.string().nullable().optional(),
    avatar_url: z.string().url().optional(),
    html_url: z.string().url(),
    blog: z.string().nullable().optional(),
    company: z.string().nullable().optional(),
    location: z.string().nullable().optional(),
    followers: z.number().int().nonnegative().optional(),
    following: z.number().int().nonnegative().optional(),
    public_repos: z.number().int().nonnegative().optional(),
    public_gists: z.number().int().nonnegative().optional(),
    created_at: z.string().datetime({ offset: true }).optional(),
    updated_at: z.string().datetime({ offset: true }).optional(),
  })
  .passthrough();
export const githubRepositorySchema = z
  .object({
    id: z.number().int().nonnegative(),
    name: z.string().min(1),
    full_name: z.string().min(1),
    description: z.string().nullable().optional(),
    html_url: z.string().url(),
    homepage: z.string().nullable().optional(),
    language: z.string().nullable().optional(),
    stargazers_count: z.number().int().nonnegative().optional(),
    forks_count: z.number().int().nonnegative().optional(),
    open_issues_count: z.number().int().nonnegative().optional(),
    created_at: z.string().datetime({ offset: true }).optional(),
    updated_at: z.string().datetime({ offset: true }).optional(),
    pushed_at: z.string().datetime({ offset: true }).nullable().optional(),
    topics: z.array(z.string()).optional(),
    archived: z.boolean().optional(),
    fork: z.boolean().optional(),
    owner: z.object({ login: z.string() }).optional(),
  })
  .passthrough();
export const githubEventSchema = z
  .object({
    id: z.string(),
    type: z.string(),
    created_at: z.string().datetime({ offset: true }),
    repo: z.object({ name: z.string(), url: z.string().url() }).optional(),
    payload: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

export type GithubProfile = {
  username: string;
  userId: number;
  displayName?: string;
  bio?: string;
  avatarUrl?: string;
  profileUrl: string;
  blogUrl?: string;
  company?: string;
  location?: string;
  followers?: number;
  following?: number;
  publicRepositories?: number;
  publicGists?: number;
  createdAt?: string;
  updatedAt?: string;
};
export type GithubRepository = {
  id: number;
  name: string;
  fullName: string;
  description?: string;
  url: string;
  homepageUrl?: string;
  language?: string;
  stars?: number;
  forks?: number;
  openIssues?: number;
  createdAt?: string;
  updatedAt?: string;
  pushedAt?: string;
  topics: string[];
  archived: boolean;
  fork: boolean;
};
export type GithubEvent = {
  id: string;
  type: string;
  createdAt: string;
  repository?: string;
  repositoryUrl?: string;
};
export type GithubRateLimit = {
  limit?: number | undefined;
  remaining?: number | undefined;
  resetAt?: string | undefined;
  retryAfterSeconds?: number | undefined;
};
export type GithubCacheStatus = "fresh" | "stale";
export type GithubProviderResult<T> = {
  data: T;
  fetchedAt: string;
  cache: GithubCacheStatus;
  rateLimit: GithubRateLimit;
};
export type RepositoryOptions = {
  perPage?: number;
  maxResults?: number;
  page?: number;
  ownership?: "owner" | "member" | "all";
  sort?: "updated" | "pushed";
  direction?: "asc" | "desc";
  forks?: boolean;
};
export type GithubProvider = {
  getUserProfile(
    username: string,
    options?: { refresh?: boolean },
  ): Promise<GithubProviderResult<GithubProfile>>;
  getRepositories(
    username: string,
    options?: RepositoryOptions & { refresh?: boolean },
  ): Promise<GithubProviderResult<GithubRepository[]>>;
  getRepository(
    owner: string,
    name: string,
    options?: { refresh?: boolean },
  ): Promise<GithubProviderResult<GithubRepository>>;
  getRecentPublicActivity(
    username: string,
    options?: { perPage?: number; refresh?: boolean },
  ): Promise<GithubProviderResult<GithubEvent[]>>;
  getRateLimitStatus(): GithubRateLimit;
  clearCache(): void;
};

export const githubSnapshotSchema = z
  .object({
    version: z.literal(1),
    username: usernameSchema,
    fetchedAt: z.string().datetime({ offset: true }),
    status: z.enum(["fresh", "stale"]),
    profile: z.object({
      username: usernameSchema,
      userId: z.number().int().nonnegative(),
      displayName: z.string().optional(),
      bio: z.string().optional(),
      avatarUrl: z.string().url().optional(),
      profileUrl: z.string().url(),
      blogUrl: z.string().url().optional(),
      company: z.string().optional(),
      location: z.string().optional(),
      followers: z.number().int().nonnegative().optional(),
      following: z.number().int().nonnegative().optional(),
      publicRepositories: z.number().int().nonnegative().optional(),
      publicGists: z.number().int().nonnegative().optional(),
      createdAt: z.string().datetime({ offset: true }).optional(),
      updatedAt: z.string().datetime({ offset: true }).optional(),
    }),
    repositories: z.array(
      z.object({
        id: z.number().int().nonnegative(),
        name: z.string(),
        fullName: z.string(),
        description: z.string().optional(),
        url: z.string().url(),
        homepageUrl: z.string().url().optional(),
        language: z.string().optional(),
        stars: z.number().int().nonnegative().optional(),
        forks: z.number().int().nonnegative().optional(),
        openIssues: z.number().int().nonnegative().optional(),
        createdAt: z.string().datetime({ offset: true }).optional(),
        updatedAt: z.string().datetime({ offset: true }).optional(),
        pushedAt: z.string().datetime({ offset: true }).optional(),
        topics: z.array(z.string()),
        archived: z.boolean(),
        fork: z.boolean(),
      }),
    ),
    contributionCalendar: githubContributionCalendarSchema.optional(),
    rateLimit: z.object({
      limit: z.number().optional(),
      remaining: z.number().optional(),
      resetAt: z.string().optional(),
      retryAfterSeconds: z.number().optional(),
    }),
  })
  .strict()
  .refine(
    (snapshot) =>
      !snapshot.contributionCalendar ||
      snapshot.contributionCalendar.username.toLowerCase() === snapshot.username.toLowerCase(),
    { message: "Contribution calendar username must match the snapshot username." },
  );
export type GithubSnapshot = z.infer<typeof githubSnapshotSchema>;

type CacheEntry = {
  value: unknown;
  storedAt: number;
  etag?: string;
  lastModified?: string;
  next?: string;
};
export class GithubApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly rateLimit?: GithubRateLimit,
  ) {
    super(message);
    this.name = "GithubApiError";
  }
}
export type GithubProviderOptions = {
  fetch?: typeof fetch;
  baseUrl?: string;
  ttlMs?: number;
  staleMs?: number;
  now?: () => number;
  cache?: Map<string, CacheEntry>;
  sleep?: (ms: number) => Promise<void>;
  maxRateLimitRetries?: number;
};
const omitUndefined = <T extends Record<string, unknown>>(v: T) =>
  Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined));
function normalizeProfile(raw: z.infer<typeof githubUserSchema>): GithubProfile {
  return omitUndefined({
    username: raw.login,
    userId: raw.id,
    displayName: clean(raw.name),
    bio: clean(raw.bio),
    avatarUrl: safeAvatarUrl(raw.avatar_url),
    profileUrl: raw.html_url,
    blogUrl: safeWebUrl(raw.blog),
    company: clean(raw.company),
    location: clean(raw.location),
    followers: raw.followers,
    following: raw.following,
    publicRepositories: raw.public_repos,
    publicGists: raw.public_gists,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  }) as GithubProfile;
}
function normalizeRepository(raw: z.infer<typeof githubRepositorySchema>): GithubRepository {
  return omitUndefined({
    id: raw.id,
    name: raw.name,
    fullName: raw.full_name,
    description: clean(raw.description),
    url: raw.html_url,
    homepageUrl: safeWebUrl(raw.homepage),
    language: clean(raw.language),
    stars: raw.stargazers_count,
    forks: raw.forks_count,
    openIssues: raw.open_issues_count,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    pushedAt: raw.pushed_at ?? undefined,
    topics: raw.topics ?? [],
    archived: raw.archived ?? false,
    fork: raw.fork ?? false,
  }) as GithubRepository;
}
function parseLinks(value: string | null, baseUrl: string): Record<string, string> {
  const links: Record<string, string> = {};
  const origin = new URL(baseUrl).origin;
  for (const part of value?.split(",") ?? []) {
    const m = part.match(/<([^>]+)>;\s*rel="([^"]+)"/);
    if (!m) continue;
    try {
      const link = new URL(m[1]!, baseUrl);
      if (link.origin === origin) links[m[2]!] = `${link.pathname}${link.search}`;
    } catch {
      /* malformed pagination links are ignored */
    }
  }
  return links;
}

export function createGithubRestProvider(options: GithubProviderOptions = {}): GithubProvider {
  const fetcher = options.fetch ?? fetch;
  const baseUrl = (options.baseUrl ?? GITHUB_API_BASE).replace(/\/$/, "");
  const ttl = options.ttlMs ?? GITHUB_CACHE_TTL_MS,
    stale = options.staleMs ?? GITHUB_CACHE_STALE_MS,
    now = options.now ?? Date.now;
  const sleep =
    options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const requestedRetries = options.maxRateLimitRetries ?? 1;
  const maxRateLimitRetries = Number.isFinite(requestedRetries)
    ? Math.max(0, Math.min(2, Math.floor(requestedRetries)))
    : 1;
  const cache = options.cache ?? new Map<string, CacheEntry>();
  const pending = new Map<string, Promise<GithubProviderResult<unknown>>>();
  let cacheGeneration = 0;
  let rateLimit: GithubRateLimit = {};
  const request = async <T>(
    url: string,
    schema: z.ZodType<T>,
    refresh = false,
  ): Promise<GithubProviderResult<T>> => {
    const key = url;
    const cached = cache.get(key);
    const age = cached ? now() - cached.storedAt : Infinity;
    if (!refresh && cached && age < ttl)
      return {
        data: cached.value as T,
        fetchedAt: new Date(cached.storedAt).toISOString(),
        cache: "fresh",
        rateLimit,
      };
    if (!refresh && cached && age < stale) {
      void perform(url, schema, key, cached).catch(() => undefined);
      return {
        data: cached.value as T,
        fetchedAt: new Date(cached.storedAt).toISOString(),
        cache: "stale",
        rateLimit,
      };
    }
    return perform(url, schema, key, cached);
  };
  const perform = async <T>(
    url: string,
    schema: z.ZodType<T>,
    key: string,
    cached?: CacheEntry,
  ): Promise<GithubProviderResult<T>> => {
    const running = pending.get(key);
    if (running) return running as Promise<GithubProviderResult<T>>;
    const generation = cacheGeneration;
    const task = (async () => {
      const headers: Record<string, string> = {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
      };
      if (cached?.etag) headers["If-None-Match"] = cached.etag;
      if (cached?.lastModified) headers["If-Modified-Since"] = cached.lastModified;
      let response: Response;
      try {
        let retries = 0;
        while (true) {
          response = await fetcher(`${baseUrl}${url}`, { headers });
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
          await sleep(Math.max(baseDelay, retryAfterMs, resetDelayMs, secondaryRateLimitDelay));
          retries++;
        }
      } catch {
        if (cached && now() - cached.storedAt < stale)
          return {
            data: cached.value as T,
            fetchedAt: new Date(cached.storedAt).toISOString(),
            cache: "stale" as const,
            rateLimit,
          };
        throw new GithubApiError("Could not reach the GitHub API.");
      }
      const h = response.headers;
      const headerNumber = (name: string) => {
        const value = h.get(name);
        return value !== null && value !== "" && Number.isFinite(Number(value))
          ? Number(value)
          : undefined;
      };
      const reset = headerNumber("x-ratelimit-reset");
      const resetTime = reset === undefined ? undefined : new Date(reset * 1000);
      rateLimit = omitUndefined({
        limit: headerNumber("x-ratelimit-limit"),
        remaining: headerNumber("x-ratelimit-remaining"),
        resetAt:
          resetTime && Number.isFinite(resetTime.getTime()) ? resetTime.toISOString() : undefined,
        retryAfterSeconds: headerNumber("retry-after"),
      }) as GithubRateLimit;
      if (response.status === 304 && cached) {
        const entry = { ...cached, storedAt: now() };
        if (generation === cacheGeneration) cache.set(key, entry);
        return {
          data: cached.value as T,
          fetchedAt: new Date(entry.storedAt).toISOString(),
          cache: "fresh" as const,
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
        if (cached && now() - cached.storedAt < stale)
          return {
            data: cached.value as T,
            fetchedAt: new Date(cached.storedAt).toISOString(),
            cache: "stale" as const,
            rateLimit,
          };
        throw new GithubApiError(msg, response.status, rateLimit);
      }
      let raw: unknown;
      try {
        raw = await response.json();
      } catch {
        throw new GithubApiError("GitHub returned malformed JSON.", response.status, rateLimit);
      }
      const parsed = schema.safeParse(raw);
      if (!parsed.success)
        throw new GithubApiError(
          "GitHub returned data in an unexpected format.",
          response.status,
          rateLimit,
        );
      const links = parseLinks(h.get("link"), baseUrl);
      const entry: CacheEntry = {
        value: parsed.data,
        storedAt: now(),
        ...(h.get("etag") ? { etag: h.get("etag")! } : {}),
        ...(h.get("last-modified") ? { lastModified: h.get("last-modified")! } : {}),
        ...(links["next"] ? { next: links["next"] } : {}),
      };
      if (generation === cacheGeneration) cache.set(key, entry);
      return {
        data: parsed.data,
        fetchedAt: new Date(entry.storedAt).toISOString(),
        cache: "fresh" as const,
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
    async getUserProfile(username, opts = {}) {
      const user = usernameSchema.parse(username);
      const r = await request(`/users/${encodeURIComponent(user)}`, githubUserSchema, opts.refresh);
      return { ...r, data: normalizeProfile(r.data) };
    },
    async getRepositories(username, opts = {}) {
      const user = usernameSchema.parse(username);
      const requestedMax = opts.maxResults ?? 100;
      const cap = Math.max(
        1,
        Math.min(Number.isFinite(requestedMax) ? Math.floor(requestedMax) : 100, 500),
      );
      const requestedPage = opts.page ?? 1;
      const perPage = Math.max(
        1,
        Math.min(Number.isFinite(opts.perPage) ? Math.floor(opts.perPage!) : 100, 100),
      );
      let next: string | undefined =
        `/users/${encodeURIComponent(user)}/repos?per_page=${perPage}&page=${Math.max(1, Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1)}&sort=${opts.sort ?? "updated"}&direction=${opts.direction ?? "desc"}&type=${opts.ownership ?? "owner"}`;
      const data: GithubRepository[] = [];
      let fetchedAt = new Date(now()).toISOString(),
        cacheStatus: GithubCacheStatus = "fresh";
      while (next && data.length < cap) {
        const r = await request(next, z.array(githubRepositorySchema), opts.refresh);
        fetchedAt = r.fetchedAt;
        if (r.cache === "stale") cacheStatus = "stale";
        for (const raw of r.data) {
          if (opts.forks !== undefined && raw.fork !== opts.forks) continue;
          data.push(normalizeRepository(raw));
          if (data.length >= cap) break;
        }
        const entry = cache.get(next);
        next = entry?.["next"];
      }
      return { data, fetchedAt, cache: cacheStatus, rateLimit };
    },
    async getRepository(owner, name, opts = {}) {
      const o = usernameSchema.parse(owner);
      if (!name || name.length > 100 || /[/?#]/.test(name))
        throw new GithubApiError("Enter a valid repository name.");
      const r = await request(
        `/repos/${encodeURIComponent(o)}/${encodeURIComponent(name)}`,
        githubRepositorySchema,
        opts.refresh,
      );
      return { ...r, data: normalizeRepository(r.data) };
    },
    async getRecentPublicActivity(username, opts = {}) {
      const u = usernameSchema.parse(username);
      const r = await request(
        `/users/${encodeURIComponent(u)}/events/public?per_page=${Math.max(1, Math.min(opts.perPage ?? 30, 100))}`,
        z.array(githubEventSchema),
        opts.refresh,
      );
      return {
        ...r,
        data: r.data.map((e) => ({
          id: e.id,
          type: e.type,
          createdAt: e.created_at,
          ...(e.repo ? { repository: e.repo.name, repositoryUrl: e.repo.url } : {}),
        })),
      };
    },
    getRateLimitStatus() {
      return rateLimit;
    },
    clearCache() {
      cacheGeneration++;
      cache.clear();
      pending.clear();
    },
  };
}

export type DataSource =
  "manual" | "github" | "local-snapshot" | "sample" | "community" | "default";
export type Provenance<T> = {
  value: T;
  source: DataSource;
  fetchedAt?: string;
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
const sourceChoiceSchema = z.enum(["manual", "github", "local-snapshot", "default"]);
export const fieldSourceSelectionSchema = z
  .object({
    displayName: sourceChoiceSchema.optional(),
    bio: sourceChoiceSchema.optional(),
    githubUrl: sourceChoiceSchema.optional(),
    blogUrl: sourceChoiceSchema.optional(),
    avatarUrl: sourceChoiceSchema.optional(),
    followers: sourceChoiceSchema.optional(),
    following: sourceChoiceSchema.optional(),
    publicRepositories: sourceChoiceSchema.optional(),
    publicGists: sourceChoiceSchema.optional(),
    skills: sourceChoiceSchema.optional(),
    projects: sourceChoiceSchema.optional(),
  })
  .strict();
export function mergeGithubProfile<T extends Record<string, unknown>>(
  manual: T,
  profile: GithubProfile,
  enabledFields: readonly ("displayName" | "bio" | "githubUrl" | "blogUrl" | "avatarUrl")[],
  manualOverrides: readonly string[] = [],
): T {
  const fieldMap = {
    displayName: profile.displayName,
    bio: profile.bio,
    githubUrl: profile.profileUrl,
    blogUrl: profile.blogUrl,
    avatarUrl: profile.avatarUrl,
  };
  const next = { ...manual };
  for (const field of enabledFields) {
    const value = fieldMap[field];
    if (value !== undefined && !manualOverrides.includes(field))
      (next as Record<string, unknown>)[field] = value;
  }
  return next;
}

/** GraphQL contribution data is separate from the delayed REST events provider. */
export type ContributionCalendarProvider = {
  getContributionCalendar(
    username: string,
    options?: { from?: string; to?: string },
  ): Promise<GithubContributionResult>;
};

export function makeGithubSnapshot(
  profile: GithubProfile,
  repositories: GithubRepository[],
  fetchedAt: string,
  rateLimit: GithubRateLimit,
  status: GithubCacheStatus = "fresh",
  contributionCalendar?: GithubContributionCalendar,
): GithubSnapshot {
  return githubSnapshotSchema.parse({
    version: 1,
    username: profile.username,
    fetchedAt,
    status,
    profile,
    repositories,
    ...(contributionCalendar ? { contributionCalendar } : {}),
    rateLimit,
  });
}
