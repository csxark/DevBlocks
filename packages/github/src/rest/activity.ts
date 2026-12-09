import { z } from "zod";
import type { GithubFetchClient } from "../client/fetch-client.ts";
import { githubEventSchema, usernameSchema } from "../schemas/index.ts";
import type { GithubEvent, GithubProviderResult } from "../types/index.ts";

export async function getRecentPublicActivity(
  client: GithubFetchClient,
  username: string,
  options: {
    perPage?: number | undefined;
    refresh?: boolean | undefined;
    signal?: AbortSignal | undefined;
  } = {},
): Promise<GithubProviderResult<GithubEvent[]>> {
  const user = usernameSchema.parse(username);
  const perPage = Math.max(1, Math.min(options.perPage ?? 30, 100));
  const result = await client.request(
    `/users/${encodeURIComponent(user)}/events/public?per_page=${perPage}`,
    z.array(githubEventSchema),
    options,
  );
  return {
    ...result,
    data: result.data.map((event) => ({
      id: event.id,
      type: event.type,
      createdAt: event.created_at,
      ...(event.repo ? { repository: event.repo.name, repositoryUrl: event.repo.url } : {}),
    })),
  };
}
