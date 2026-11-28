# GitHub contribution authorization

The public profile and repository REST provider does not require authorization. Contribution calendars use GraphQL and are an optional, separate capability. The connection is disabled unless the server has all four environment bindings:

- `GITHUB_APP_CLIENT_ID`
- `GITHUB_APP_CLIENT_SECRET`
- `GITHUB_APP_REDIRECT_URI`
- `GITHUB_APP_SESSION_SECRET`

Configure these values in the production Worker/server environment, never in `VITE_*` variables, browser code, checked-in files, or client-visible build configuration. The client secret and session secret must be server-only secrets. The session secret must contain at least 32 characters of cryptographically random material. Rotating it invalidates existing browser sessions.

Register a GitHub App with the callback URL set to the exact deployment origin plus `/api/github/auth/callback`. Configure public profile access only; do not grant repository access or private contribution access. User authorization requests only `offline_access` to receive expiring user access tokens and refresh tokens. The flow uses unpredictable state and PKCE S256. Redirect URI origin and callback path are checked server-side.

The Worker exchanges the one-time authorization code and refreshes tokens server-side. Access and refresh tokens are encrypted with AES-GCM into a `Secure` (on HTTPS), `HttpOnly`, `SameSite=Lax` cookie; they are never returned to the browser or written to localStorage. The cookie is scoped to the GitHub API paths and capped at 30 days or the token's expiry, whichever is sooner. The authorization status endpoint exposes only whether a session exists and the GitHub login.

Endpoints:

- `GET /api/github/auth/status` — reports whether the integration is configured and connected.
- `GET /api/github/auth/start` — begins GitHub App authorization.
- `GET /api/github/auth/callback` — validates state and exchanges the authorization code.
- `GET /api/github/contributions` — fetches the authorized account's normalized public calendar.
- `POST /api/github/auth/disconnect` — same-origin-only local session removal.

Disconnect removes the encrypted local session but does not revoke the GitHub App grant. Users can revoke that grant in GitHub settings. No OAuth or token handling is implemented in the CLI. If any server binding is missing or invalid, authorization stays disabled; the Profile page continues to support public REST profile/repository previews and the contribution timeline remains labelled sample/unavailable until a calendar snapshot is imported.

The current deployment repo contains no production OAuth secret bindings. Configure these values in the deployment environment before enabling the flow; do not create a browser-only token exchange as a workaround.
