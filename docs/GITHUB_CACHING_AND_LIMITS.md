# GitHub caching and rate limits

The provider sends `Accept: application/vnd.github+json` and the centrally configured `X-GitHub-Api-Version`. In-memory responses are fresh for 15 minutes by default and may be served stale for up to 24 hours while a background revalidation runs. ETag and Last-Modified values are used for conditional requests. Concurrent requests for the same URL are deduplicated. Callers can set TTLs, stale windows, and explicitly refresh.

Rate-limit limit, remaining, reset, and Retry-After headers are exposed as metadata. HTTP 403/429 responses are reported without aggressive retries. When a still-usable cached response exists, it is returned as stale. Network failure has the same stale fallback. The provider does not assume a fixed quota.

The authenticated GraphQL calendar provider uses a 6-hour fresh window and serves stale data for up to 7 days while revalidating. Its cache is per Worker isolate and keyed by account and requested date range; browser snapshots use localStorage and are marked stale after 6 hours. GraphQL `rateLimit` values are exposed in the response. A rate-limited or invalid GraphQL response is not retried aggressively; an available stale calendar may be used. The normalized calendar records its actual retrieval timestamp. GraphQL does not use REST ETag/Last-Modified conditionals.

The CLI stores a validated normalized snapshot under `.devblocks/data/github-profile.json`; `build`, `validate`, and `sync` remain offline. `profile fetch --refresh` refreshes public REST data but preserves a saved same-user contribution calendar.

Requests are scoped to a username or an explicitly requested repository. Pagination follows GitHub's `Link` response header. Repository retrieval defaults to updated ordering; this is not a popularity ranking.
