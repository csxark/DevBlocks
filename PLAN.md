# DevBlocks Project Roadmap (`PLAN.md`)

This roadmap distinguishes implemented engineering milestones from remaining external operational tasks and planned future phases. Dates and unconfirmed external endpoints are intentionally omitted until finalized.

---

## Completed Engineering Milestones

> **Verification Note:** Core unit, schema, security, package boundary, package build, standalone CLI, web build, and local functional Chromium E2E suites pass on the codebase. External live deployment verification (live GitHub App OAuth credentials in Cloudflare Workers and canonical Ubuntu CI execution for Linux-specific screenshot baselines and Linux symlink tests) remains pending repository CI/deployment setup.

| Phase          | Milestone                                          | Status & Notes                                                                                                                                                                                                                                                                                                                                                       |
| -------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phase 1**    | Initial Web Application & Registry                 | **Implemented** — Built-in component gallery, detail pages, search, category filters, and core web app shell.                                                                                                                                                                                                                                                        |
| **Phase 1.1**  | Profile Architecture & Playground                  | **Implemented** — Centralized `DeveloperProfile` store, visual composition playground, undo/redo, live React previews, and Markdown/ZIP exports.                                                                                                                                                                                                                     |
| **Phase 2A**   | Satori SVG Rendering Engine                        | **Implemented** — Deterministic Satori renderer (`@devblocks/renderer-svg`), bundled Inter/JetBrains Mono fonts, `layout.wasm`, SVG validator, browser Web Worker + main-thread fallback.                                                                                                                                                                            |
| **Phase 2B**   | Standalone CLI                                     | **Implemented** — Single-file bundled CLI (`@devblocks/cli`) with `init`, `add`, `remove`, `list`, `validate`, `build`, `sync`, and path/symlink containment guards.                                                                                                                                                                                                 |
| **Phase 2C**   | Independent Package Ecosystem & `@devblocks/react` | **Implemented** — Multi-package monorepo boundaries enforced by tests, eight SSR-compatible React components, tarball verification (`scripts/pack-check.mjs`). Packages remain `private: true` until Phase 5.                                                                                                                                                        |
| **Phase 3A**   | GitHub REST Integration                            | **Implemented** — Source-aware profile & repository integration via native Fetch (`GET /users/{username}`, `repos`, `events/public`, `repos/{owner}/{repo}`, `rate_limit`), ETag caching, offline CLI snapshots (`github fetch`).                                                                                                                                    |
| **Phase 3B**   | GitHub GraphQL Contribution Calendar               | **Implemented** — Normalized GraphQL `contributionsCollection` query & `ContributionTimeline` calendar visualization across React & Satori SVG renderers.                                                                                                                                                                                                            |
| **Phase 3B.1** | Authentication Hardening & Durable Object Sessions | **Implemented in code** — Server-side PKCE OAuth flow, AES-GCM encrypted tokens in Cloudflare SQLite Durable Object (`GithubAuthStore`), unit/mocked E2E verified. **Live deployment verification against a production Cloudflare Worker + GitHub App remains pending.**                                                                                             |
| **Phase 4A**   | Declarative Community Component Registry           | **Implemented** — Strict Zod declarative preset & composition specs, SHA-256 index parity, HTTPS static registry client, lockfile (`devblocks.lock.json`), CLI registry commands, `/community` UI & playground expansion.                                                                                                                                            |
| **Phase 4A.1** | Registry Stabilization & Open-Source Refactor      | **Implemented in code** — GitHub rate-limit fast-fail fix, React Router + native Cloudflare Worker migration, complete removal of legacy builder branding and prior routing/SSR frameworks, modular native Fetch `@devblocks/github` refactor, contributor templates/workflows/docs. **Canonical Linux CI run & Linux visual baseline sign-off pending CI trigger.** |

---

## Planned Phases (Committed Roadmap)

### Phase 4B: Official Static Registry Hosting

- **Goals:** Publish the verified official remote static registry index and curated starter presets/compositions.
- **Technical Tasks:**
  1. Finalize canonical GitHub organization/repository URL and static CDN hosting target.
  2. Configure PR-based registry merge + automated SHA-256 `registry.json` index generation via GitHub Actions.
  3. Enable the verified default remote registry source in `@devblocks/registry` and CLI configuration while preserving offline-first operation.
- **Dependencies:** Phase 4A.1 CI verification and official repository URL confirmation.
- **Risks:** Broken compatibility bounds or stale CDN cache invalidation across client tools.
- **Acceptance Criteria:** `devblocks search` and `/community` discover official remote presets over HTTPS with zero code execution, strict schema checks pass, and offline project builds never fail when offline.

### Phase 4C: Expanded Component Ecosystem & Community Governance

- **Goals:** Grow vetted themes, preset categories, and contributor governance workflows.
- **Technical Tasks:**
  1. Define clear maintainer review SLAs, automated PR checks for new built-in renderers, and theme contrast checks.
  2. Add optional language font packs and accessibility audit tests across every preset variation.
  3. Evaluate signed release checksums/attestation design if third-party preset maintainers scale beyond PR-based review.
- **Dependencies:** Phase 4B registry hosting and governance approval.
- **Acceptance Criteria:** External contributors can propose, test locally, and ship new components and presets with reproducible CI verification.

### Phase 5: Public npm Package Publication

- **Goals:** Publish `@devblocks/core`, `@devblocks/registry`, `@devblocks/renderer-svg`, `@devblocks/react`, `@devblocks/github`, and `@devblocks/cli` to npm.
- **Technical Tasks:**
  1. Claim/verify the `@devblocks` npm scope ownership.
  2. Configure GitHub OIDC trusted publishers on npmjs.com and the protected `npm-release` GitHub environment.
  3. Complete `docs/PACKAGING_AND_RELEASE.md` checklist, remove `"private": true` cleanly, and execute `.github/workflows/release.yml`.
- **Dependencies:** Confirmed repository metadata, npm scope ownership, and green `npm run pack:check`.
- **Acceptance Criteria:** Consumers outside this monorepo can `npx @devblocks/cli` or `npm install @devblocks/react` cleanly with verified provenance attestations.

---

## Future Provider Integrations & Long-Term Exploratory Ideas

### Planned Provider Adapters (Beyond Phase 5 Scope)

- **GitLab Provider (`@devblocks/gitlab`)**: Native Fetch integration against GitLab REST/GraphQL endpoints mirroring `DataSource` provenance separation.
- **Competitive Programming Providers (Codeforces / LeetCode)**: Optional read-only adapters generating normalized rating/contest snapshots without violating CORS/privacy guarantees.
- **Multi-Source Profile Aggregation**: Explicit per-field source precedence across multiple connected developer platforms.

### Exploratory / Uncommitted Long-Term Ideas

- **AI-assisted composition suggestions**: Client-configurable prompt-to-composition JSON generator validated strictly against the declarative registry schema.
- **Theme packs & custom layout grids**: Declarative multi-column composition grids exportable cleanly to Markdown tables/SVGs.
- **Community showcase gallery enhancements**: Curated collections indexed statically in CI without centralized user accounts or telemetry tracking.
