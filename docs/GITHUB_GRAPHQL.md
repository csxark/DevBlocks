# GitHub contribution GraphQL

The optional calendar request posts to `https://api.github.com/graphql` using a server-side GitHub App user access token. It requests the authorized user's `contributionsCollection`, including `contributionCalendar`, total commits, issues, and pull requests for an explicit bounded date range. It does not retrieve another account's calendar.

The adapter normalizes and validates every response before returning it. It reports actual retrieval time, fresh/stale state, and GraphQL rate-limit metadata. A cached stale calendar may be used when GitHub is rate-limited or temporarily unreachable; callers must retain the `stale` status. GraphQL results are not synthesized from REST events. See [contribution data model](CONTRIBUTION_DATA_MODEL.md).

## Live smoke test

Use a staging deployment and a dedicated test account with the calendar authorization flow enabled. Do not use a production user's cookie. The script requires:

- `DEVBLOCKS_SMOKE_BASE_URL` — the HTTPS staging origin (HTTP is accepted only for localhost).
- `DEVBLOCKS_SMOKE_SESSION_COOKIE` — the full opaque session cookie pair, passed only in the process environment.
- Optional `DEVBLOCKS_SMOKE_USERNAME`, `DEVBLOCKS_SMOKE_FROM`, and `DEVBLOCKS_SMOKE_TO`.

Run:

```sh
node scripts/github-contribution-smoke.mjs
```

Provide the values using a local secret manager or CI's masked environment mechanism. Do not place the cookie in a source file, command argument, test fixture, shell transcript, artifact, or log. The script never prints it. It refuses insecure remote URLs and validates response shape, account, requested date range, fresh retrieval timestamp, chronological daily values, weekday mapping, and total-count consistency. Use an unused date range if the provider serves a cached response; the script intentionally does not bypass normal cache or rate-limit policy.

Successful output contains only a JSON summary with username, range, retrieval timestamp, day count, total contributions, and remaining rate-limit metadata. A failed HTTP status or invalid response exits nonzero without dumping the response body. This smoke test verifies the live server-to-GitHub path; mocked provider and browser tests remain the deterministic CI coverage.

## Limitations

- REST public user events are delayed and are not a contribution calendar.
- The calendar reflects GitHub's visibility and contribution rules; it is not a complete record of all professional activity.
- No GraphQL contribution fetch happens without explicit user authorization and a user-triggered request.
- No private repository, organization, write, or OAuth-token operation is exposed to the browser or CLI.
