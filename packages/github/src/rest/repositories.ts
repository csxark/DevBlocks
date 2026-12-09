import { z } from "zod";
import { GithubApiError } from "../client/errors.ts";
import type { GithubFetchClient } from "../client/fetch-client.ts";
import { normalizeRepository } from "../normalization/index.ts";
import { githubRepositorySchema, usernameSchema } from "../schemas/index.ts";
import type {
  GithubCacheStatus,
  GithubProviderResult,
  GithubRepository,
  RepositoryOptions,
} from "../types/index.ts";

export async function getRepositories(
  client: GithubFetchClient,
  username: string,
  options: RepositoryOptions & { refresh?: boolean | undefined } = {},
  now: () => number = Date.now,
): Promise<GithubProviderResult<GithubRepository[]>> {
  const user = usernameSchema.parse(username);
  const requestedMax = options.maxResults ?? 100;
  const cap = Math.max(
    1,
    Math.min(Number.isFinite(requestedMax) ? Math.floor(requestedMax) : 100, 500),
  );
  const requestedPage = options.page ?? 1;
  const perPage = Math.max(
    1,
    Math.min(Number.isFinite(options.perPage) ? Math.floor(options.perPage!) : 100, 100),
  );
  let next: string | undefined =
    `/users/${encodeURIComponent(user)}/repos?per_page=${perPage}&page=${Math.max(
      1,
      Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1,
    )}&sort=${options.sort ?? "updated"}&direction=${options.direction ?? "desc"}&type=${
      options.ownership ?? "owner"
    }`;

  const data: GithubRepository[] = [];
  let fetchedAt = new Date(now()).toISOString();
  let cacheStatus: GithubCacheStatus = "fresh";

  while (next && data.length < cap) {
    const pageResult = await client.request(next, z.array(githubRepositorySchema), {
      refresh: options.refresh,
      signal: options.signal,
    });
    fetchedAt = pageResult.fetchedAt;
    if (pageResult.cache === "stale") cacheStatus = "stale";
    for (const raw of pageResult.data) {
      if (options.forks !== undefined && raw.fork !== options.forks) continue;
      data.push(normalizeRepository(raw));
      if (data.length >= cap) break;
    }
    const entry = client.getCachedEntry(next);
    next = entry?.next;
  }

  return { data, fetchedAt, cache: cacheStatus, rateLimit: client.getRateLimit() };
}

export async function getRepository(
  client: GithubFetchClient,
  owner: string,
  name: string,
  options: { refresh?: boolean | undefined; signal?: AbortSignal | undefined } = {},
): Promise<GithubProviderResult<GithubRepository>> {
  const validOwner = usernameSchema.parse(owner);
  if (!name || name.length > 100 || /[/?#]/.test(name)) {
    throw new GithubApiError("Enter a valid repository name.");
  }
  const result = await client.request(
    `/repos/${encodeURIComponent(validOwner)}/${encodeURIComponent(name)}`,
    githubRepositorySchema,
    options,
  );
  return { ...result, data: normalizeRepository(result.data) };
}
