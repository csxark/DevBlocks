# GitHub caching and rate limits

The provider sends `Accept: application/vnd.github+json` and the centrally configured `X-GitHub-Api-Version`. In-memory responses are fresh for 15 minutes by default and may be served stale for up to 24 hours while a background revalidation runs. ETag and Last-Modified values are used for conditional requests. Concurrent requests for the same URL are deduplicated. Callers can set TTLs, stale windows, and explicitly refresh.

Rate-limit limit, remaining, reset, and Retry-After headers are exposed as metadata. HTTP 403/429 responses are reported without aggressive retries. When a still-usable cached response exists, it is returned as stale. Network failure has the same stale fallback. The provider does not assume a fixed quota. The CLI stores a validated normalized snapshot under `.devblocks/data/github-profile.json`; build, validate, and sync remain offline.

Requests are scoped to a username or an explicitly requested repository. Pagination follows GitHub's `Link` response header. Repository retrieval defaults to updated ordering; this is not a popularity ranking.
