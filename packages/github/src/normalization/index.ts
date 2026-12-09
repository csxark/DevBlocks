import type { z } from "zod";
import {
  githubRepositorySchema,
  githubRateLimitResponseSchema,
  githubSnapshotSchema,
  githubUserSchema,
  type GithubSnapshot,
} from "../schemas/index.ts";
import type {
  GithubCacheStatus,
  GithubProfile,
  GithubRateLimit,
  GithubRateLimitOverview,
  GithubRepository,
} from "../types/index.ts";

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

export const omitUndefined = <T extends Record<string, unknown>>(v: T) =>
  Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined));

export function normalizeProfile(raw: z.infer<typeof githubUserSchema>): GithubProfile {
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

export function normalizeRepository(raw: z.infer<typeof githubRepositorySchema>): GithubRepository {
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

export function normalizeRateLimitOverview(
  raw: z.infer<typeof githubRateLimitResponseSchema>,
): GithubRateLimitOverview {
  const mapBucket = (bucket: {
    limit: number;
    remaining: number;
    reset: number;
  }): GithubRateLimit => ({
    limit: bucket.limit,
    remaining: bucket.remaining,
    resetAt: new Date(bucket.reset * 1000).toISOString(),
  });
  return {
    core: mapBucket(raw.resources.core),
    ...(raw.resources.graphql ? { graphql: mapBucket(raw.resources.graphql) } : {}),
  };
}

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
    if (value !== undefined && !manualOverrides.includes(field)) {
      (next as Record<string, unknown>)[field] = value;
    }
  }
  return next;
}

export function makeGithubSnapshot(
  profile: GithubProfile,
  repositories: GithubRepository[],
  fetchedAt: string,
  rateLimit: GithubRateLimit,
  status: GithubCacheStatus = "fresh",
  contributionCalendar?: GithubSnapshot["contributionCalendar"],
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
