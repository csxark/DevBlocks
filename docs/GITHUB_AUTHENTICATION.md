# GitHub authentication

Public profile and repository reads use GitHub REST without authorization. The contribution calendar is a separate, optional user-authorized GitHub App capability. No OAuth, credentials, or GraphQL request is needed for the playground, React package, SVG renderer, or ordinary CLI build.

## Server configuration

Configure these values only in the server/Worker environment:

- `GITHUB_APP_CLIENT_ID`
- `GITHUB_APP_CLIENT_SECRET`
- `GITHUB_APP_REDIRECT_URI`
- `GITHUB_APP_SESSION_SECRET` (at least 43 characters of cryptographically random material)
- `GITHUB_AUTH_STORE` (Cloudflare Durable Object binding)

Register the exact redirect URI `<deployment-origin>/api/github/auth/callback` in the GitHub App settings. The configured callback origin must match the request origin. Do not expose secrets through `VITE_*`, checked-in files, browser bundles, or logs. Rotating the session secret invalidates existing sessions.

If all four app values are absent, status is `unconfigured`. Partial or invalid values report `invalid`; missing Durable Object binding reports `temporarily-unavailable`. These states disable the calendar connection without affecting public REST previews.

## Authorization and session handling

The flow uses a cryptographically random `state`, PKCE S256, a 10-minute server-side flow record, and one-time transactional state consumption. Successful authorization creates a new random session ID; reauthorization invalidates the previous session to prevent fixation. Cookies contain only opaque IDs, not tokens. The Durable Object stores AES-GCM-encrypted flow/session values, and refresh-token rotation is serialized with an expiring per-session lock.

Production cookies use `__Host-`, `Secure`, `HttpOnly`, `SameSite=Lax`, and `Path=/`; local HTTP uses a non-prefixed cookie name. Same-origin POST actions require a matching `Origin` and reject `Sec-Fetch-Site: cross-site`. Tokens stay server-side and are never sent to client code or localStorage.

Disconnect first removes the local session and then attempts GitHub App grant revocation using the server-side client credentials. If remote revocation fails, local access is still removed and the user is told to revoke the grant in GitHub settings. Imported calendar data remains in the profile.

## Endpoints

- `GET /api/github/auth/status` — reports availability and connection state, never tokens.
- `GET /api/github/auth/start` — begins the authorization flow.
- `GET /api/github/auth/callback` — validates and consumes state, exchanges the code, and creates the server-side session.
- `GET /api/github/contributions` — fetches the authorized account's normalized public contribution calendar.
- `POST /api/github/auth/disconnect` — same-origin local disconnect and best-effort grant revocation.

The app requests `offline_access` for refresh-token support and does not request private repository or organization access. GitHub's data visibility and app permissions remain authoritative. There is no OAuth or token handling in the CLI.

## Operational smoke test

For an authorized, non-production test account, see [GitHub GraphQL](GITHUB_GRAPHQL.md) and run `node scripts/github-contribution-smoke.mjs`. Supply the staging URL and opaque session cookie through an ephemeral secret manager or process environment; never put the cookie in source, command-line arguments, CI output, or screenshots. The script refuses non-HTTPS remote URLs, checks that the response was fetched during the test rather than served from cache, validates normalized totals and dates, and prints only a safe summary.
