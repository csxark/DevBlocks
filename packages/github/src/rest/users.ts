import type { GithubFetchClient } from "../client/fetch-client.ts";
import { normalizeProfile } from "../normalization/index.ts";
import { githubUserSchema, usernameSchema } from "../schemas/index.ts";
import type { GithubProfile, GithubProviderResult } from "../types/index.ts";

export async function getUserProfile(
  client: GithubFetchClient,
  username: string,
  options: { refresh?: boolean | undefined; signal?: AbortSignal | undefined } = {},
): Promise<GithubProviderResult<GithubProfile>> {
  const user = usernameSchema.parse(username);
  const result = await client.request(
    `/users/${encodeURIComponent(user)}`,
    githubUserSchema,
    options,
  );
  return { ...result, data: normalizeProfile(result.data) };
}
