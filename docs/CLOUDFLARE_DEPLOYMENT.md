# Cloudflare Worker deployment

The optional contribution-calendar authorization requires persistent server-side storage. The checked-in [`wrangler.jsonc`](../wrangler.jsonc) configures the Worker entry point, static assets, `GITHUB_AUTH_STORE` Durable Object binding, and the initial SQLite-backed Durable Object migration. Nitro detects [`exports.cloudflare.ts`](../exports.cloudflare.ts), which re-exports `GithubAuthStore` into the generated Worker entrypoint.

## Setup

1. Build the production Worker output using the project's locked toolchain.
2. Verify `.output/server/index.mjs` and `.output/public` exist.
3. Configure the GitHub App callback URL as the exact deployed origin followed by `/api/github/auth/callback`.
4. Using the Wrangler CLI version pinned by your deployment environment, set server secrets without adding them to source control:

   ```sh
   wrangler secret put GITHUB_APP_CLIENT_ID
   wrangler secret put GITHUB_APP_CLIENT_SECRET
   wrangler secret put GITHUB_APP_REDIRECT_URI
   wrangler secret put GITHUB_APP_SESSION_SECRET
   ```

5. Deploy the generated Worker configuration (`.output/server/wrangler.json`) using that same Wrangler version, and confirm the Durable Object migration completes.
6. Check `GET /api/github/auth/status`. It must report `availability: "configured"` before attempting authorization.

`GITHUB_APP_SESSION_SECRET` must be at least 43 characters of cryptographically random material. Store values in Cloudflare secrets, not `[vars]`, browser settings, `.env` files, or build-time `VITE_*` variables. Never run a production deploy with blank or placeholder credentials. Wrangler is not vendored by this repository, so the deployment environment must pin and maintain its CLI version.

## Local development

Copy `.dev.vars.example` to `.dev.vars` for local Wrangler use and enter local-only values there. Keep `.dev.vars` untracked. The example is blank so the calendar connection stays disabled by default; public REST profile and repository previews continue to work. Use a separate GitHub App callback URL for the local server.

## Compatibility and operational notes

- Keep the Durable Object class name and migration history stable after deployment. Add future migrations with new tags rather than editing a deployed migration.
- Durable Object storage is the source of truth for opaque session IDs; browser cookies do not contain OAuth tokens.
- Cloudflare's Durable Object storage provides persistence across Worker isolates. Application values are additionally encrypted before storage.
- The default auth cookie lifetime is capped at 30 days and at the refresh-token expiry; a fresh session is issued after reauthorization.
- Without the binding, the status endpoint reports `temporarily-unavailable`. Without complete app configuration, it reports `unconfigured` or `invalid`; no browser-side fallback is used.
- Review Worker logs and Cloudflare observability settings to ensure request bodies, cookies, and authorization headers are not captured.

See [GitHub authentication](GITHUB_AUTHENTICATION.md) for the flow and [GitHub GraphQL](GITHUB_GRAPHQL.md) for the live smoke test.
