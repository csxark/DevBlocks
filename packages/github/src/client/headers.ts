/** Centralized GitHub REST and GraphQL API configuration. */
export const GITHUB_API_VERSION = "2022-11-28";
export const GITHUB_API_BASE = "https://api.github.com";
export const GITHUB_GRAPHQL_ENDPOINT = "https://api.github.com/graphql";
export const GITHUB_ACCEPT_HEADER = "application/vnd.github+json";

export function buildGithubHeaders(
  options: {
    apiVersion?: string | undefined;
    etag?: string | undefined;
    lastModified?: string | undefined;
    token?: string | undefined;
    contentType?: string | undefined;
  } = {},
): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: GITHUB_ACCEPT_HEADER,
    "X-GitHub-Api-Version": options.apiVersion ?? GITHUB_API_VERSION,
  };
  if (options.etag) headers["If-None-Match"] = options.etag;
  if (options.lastModified) headers["If-Modified-Since"] = options.lastModified;
  if (options.contentType) headers["Content-Type"] = options.contentType;
  if (options.token) headers["Authorization"] = `Bearer ${options.token}`;
  return headers;
}
