import type { CacheEntry } from "../types/index.ts";

export const GITHUB_CACHE_TTL_MS = 15 * 60_000;
export const GITHUB_CACHE_STALE_MS = 24 * 60 * 60_000;

export function createCacheStore<T>(initial?: Map<string, T>) {
  return initial ?? new Map<string, T>();
}

export function parsePaginationLinks(
  value: string | null,
  baseUrl: string,
): Record<string, string> {
  const links: Record<string, string> = {};
  const origin = new URL(baseUrl).origin;
  for (const part of value?.split(",") ?? []) {
    const match = part.match(/<([^>]+)>;\s*rel="([^"]+)"/);
    if (!match) continue;
    try {
      const link = new URL(match[1]!, baseUrl);
      if (link.origin === origin) links[match[2]!] = `${link.pathname}${link.search}`;
    } catch {
      /* malformed pagination links are ignored */
    }
  }
  return links;
}

export type RestCacheMap = Map<string, CacheEntry>;
