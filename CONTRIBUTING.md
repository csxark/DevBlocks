# Contributing to DevBlocks

## 1. Welcome to DevBlocks

DevBlocks is an open-source ecosystem for customizable developer profiles, combining reusable React components, deterministic Satori-rendered SVGs, a browser visual playground, a native Fetch GitHub client, and a standalone CLI.

We value clear engineering, strict security boundaries, thorough tests, and documentation that respects every developer's time. Thank you for helping improve DevBlocks.

---

## 2. What Contributions Are Valuable

- Bug fixes in `@devblocks/*` packages, the Cloudflare Worker `/api/github/*` handler, or the web application.
- Accessibility improvements, responsive polish, and deterministic SVG layout refinements.
- New declarative **component presets** and **compositions** in the Community Registry format.
- Test coverage (unit, security, schema, CLI offline, and Chromium E2E).
- Documentation fixes, clarifications, and starter examples.
- Proposals for new built-in components, themes, or platform providers.

---

## 3. Before Opening an Issue

1. Search existing open and closed issues to avoid duplicates.
2. Confirm you can reproduce the problem on the current codebase (`npm test`, `npm run build:packages`, `npm run dev`).
3. Use the structured GitHub issue forms under `.github/ISSUE_TEMPLATE/` so maintainers have reproduction details and package scope up front.
4. For **security vulnerabilities**, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

---

## 4. Project Architecture

DevBlocks enforces a strict six-package acyclic dependency graph validated on every CI run by [packages/core/test/boundaries.test.ts](packages/core/test/boundaries.test.ts):

```text
@devblocks/core           (no internal or framework runtime dependencies; zod only)
  ├── @devblocks/registry (depends on core, zod)
  ├── @devblocks/github   (depends on core, zod; pure Fetch REST/GraphQL, no node:*)
  ├── @devblocks/react    (depends on core, registry; React >=18.2 peer)
  ├── @devblocks/renderer-svg (depends on core, registry, satori, fast-xml-parser)
  └── @devblocks/cli      (bundles core, registry, renderer-svg, github + commander/picocolors/zod)
```

Key architectural invariants:

- **One specification**: Built-in manifests live as plain declarative data in `packages/registry/src/manifests/`. React views live in `packages/react`, SVG renderers in `packages/renderer-svg`.
- **Zero app imports inside packages**: Packages must never import `src/` (`@/`).
- **Explicit `.ts`/`.tsx` extensions inside `packages/*/src`**: Required for `tsc` declaration and Node ESM `dist/` emission via `scripts/build-packages.mjs`.
- **Environment separation**: `core`, `registry`, and `github` must not reference `window`, `document`, `localStorage`, or `node:*` built-ins. Node APIs (`node:*`) are permitted only in `packages/cli` and `packages/renderer-svg/src/node/`.
- **Web app isolation**: The web app under `src/` imports `svgDataUrl` and loads `@devblocks/renderer-svg` only inside the Web Worker (`src/renderers/svg-worker.ts`) or lazy fallback engine (`src/renderers/svg-engine.ts`), keeping Satori out of main entry chunks.

---

## 5. Development Environment Prerequisites

- **Node.js `>=20.11`** (CI runs Node 22).
- **npm** (workspaces-compatible npm 10+ bundled with Node 20/22).
- **Git** with standard line-ending handling.
- **Docker** (optional, recommended on macOS/Windows to match canonical Ubuntu Chromium font rendering for visual regression baselines).

---

## 6. Repository Setup

```sh
git clone https://github.com/csxark/DevBlocks.git
cd DevBlocks
npm ci
```

During local development, `tsconfig.json`, `vitest.config.ts`, and `vite.config.ts` map `@devblocks/*` directly to workspace TypeScript sources through [scripts/workspace-aliases.ts](scripts/workspace-aliases.ts).

---

## 7. Package Manager Instructions

- The repository uses **npm workspaces** (`package.json` `"workspaces": ["packages/*"]`) locked by `package-lock.json`.
- Use `npm ci` in CI and clean environments; use `npm install <pkg>` only when intentionally updating dependencies across a workspace or root manifest.
- Never commit `.env` or `.dev.vars` files containing secrets.

---

## 8. Local Development

Start the Vite dev server (`http://localhost:8080`, including local `/api/github/*` middleware mirroring the Cloudflare Worker):

```sh
npm run dev
```

For GitHub OAuth contribution calendar testing with Wrangler locally, copy `.dev.vars.example` to `.dev.vars` (kept untracked) and configure a local GitHub App callback (`http://localhost:8787/api/github/auth/callback` or your Wrangler port). Public REST profile previews work out of the box without any secrets.

---

## 9. Build Commands

```sh
npm run build:packages    # Compile all packages to packages/*/dist in topological order
npm run build:cli         # Bundle packages/cli/dist/devblocks.mjs + fonts + layout.wasm
npm run build             # Build Vite SPA production output into dist/client/
npm run bundle:report     # Print raw/gzip/brotli bundle sizes after build + pack:check
```

---

## 10. Typecheck

```sh
npx tsc --noEmit
```

The workspace enforces `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, and `noPropertyAccessFromIndexSignature: true`.

---

## 11. Lint

```sh
npm run lint              # Run ESLint across workspace files
npx prettier --check .    # Verify formatting without modifying files
npm run format            # Auto-format modified files with Prettier
```

Keep formatting changes scoped to files you intentionally modify rather than reformatting unrelated legacy code.

---

## 12. Unit Testing

```sh
npm test                  # Run full Vitest suite once
npm run test:watch        # Interactive Vitest watch mode
```

Specific suites:

```sh
npx vitest run packages/core/test/boundaries.test.ts
npx vitest run packages/registry/test/security.test.ts packages/registry/test/registry-schema.test.ts
npx vitest run packages/github
npx vitest run packages/cli
```

> **Windows Note:** `packages/cli/test/cli.test.ts` and `packages/cli/test/community.test.ts` include symlink-escape security assertions. On Windows hosts without Developer Mode or elevated symlink privileges, Node raises `EPERM` when creating test symlinks and those two specific symlink assertions skip with an explicit diagnostic log while keeping path-traversal checks active. Ubuntu Linux CI runs every symlink security test unconditionally.

---

## 13. Browser Testing

```sh
npx playwright install chromium   # One-time Chromium download
npm run test:e2e                  # Run Playwright functional & visual suites
```

Visual screenshot baselines in [e2e/\_\_screenshots\_\_/](e2e/__screenshots__/) are calibrated on Ubuntu Linux (`mcr.microsoft.com/playwright:v1.59.0-noble`). **Never** commit baseline updates generated on Windows or macOS. Read [docs/BROWSER_TESTING.md](docs/BROWSER_TESTING.md) before modifying or updating visual baselines.

---

## 14. Package Validation

Before submitting changes that affect published package files, `exports`, `package.json`, or `dist/` generation:

```sh
npm run build:packages
npm run build:cli
npm run pack:check
```

`scripts/pack-check.mjs` runs `npm pack`, installs real `.tgz` tarballs into isolated temporary projects outside the monorepo, tests React 18.2 and React 19 SSR, validates `tsconfig` strict `NodeNext` types with `skipLibCheck: false`, bundles with Vite, and runs the standalone CLI tarball offline.

---

## 15. Component Contribution Guidelines

Before building a new component:

1. Check whether an existing built-in component preset (`component-preset`) or multi-block composition (`composition`) already covers the use case.
2. For genuinely new component primitives, follow [the Community Registry specification](docs/REGISTRY_SPECIFICATION.md) or propose it using `.github/ISSUE_TEMPLATE/component_proposal.yml`.
3. Every built-in component must define:
   - Manifest in `packages/registry/src/manifests/` (`meta`, `preview`, `properties`, `defaults`, `themes`, `examples`, `docs`, `renderer`, `summary`).
   - React component in `packages/react/src/components/`.
   - Satori SVG renderer in `packages/renderer-svg/src/components/`.

---

## 16. React Component Requirements

- Accept shared `theme`, `profile`, `className`, `style`, `id`, and `aria-label` props.
- Use inline styling backed by resolved `ThemeTokens` and `--db-*` CSS custom properties — **never require Tailwind in consumer React apps**.
- Render clean semantic HTML (`<section>` / `<article>`, accessible `aria-label`, explicit image `alt` text).
- Validate external links (permit only safe `http:`/`https:` URLs).
- Zero browser globals (`window`, `document`, `localStorage`) during render so SSR (`renderToString`, streaming SSR) works in React 18.2 and React 19.

---

## 17. Satori SVG Renderer Requirements

- Implement a **trusted renderer** inside `packages/renderer-svg/src/components/` only using `SvgTheme` tokens and bundled fonts (never fetch remote fonts or images at render time).
- Deterministic output: identical `(component, config, profile, theme)` inputs must produce byte-for-byte identical SVG markup.
- Every output passes `validateSvg()` in `packages/renderer-svg/src/engine/svg-validator.ts` (blocking `<script>`, event handlers, foreignObjects, and invalid external hrefs).
- Add unit tests in `packages/renderer-svg/test/visual.test.ts` and `src/test/svg-engine.test.ts`.

### Adding a Trusted Renderer vs. Creating a Community Declarative Preset

- **Trusted built-in renderer**: Executable React + Satori TypeScript modules audited by maintainers, bundled into `@devblocks/react` and `@devblocks/renderer-svg`, and registered in `@devblocks/registry`. Required when introducing a brand-new visual primitive.
- **Community declarative preset / composition**: A static JSON `manifest.json` referencing one or more of the existing allowlisted trusted renderer IDs with schema-validated properties and themes. No TypeScript, JSX, CSS, or scripts are shipped or executed.

---

## 18. Theme Contribution Guidelines

- Themes live in `packages/core/src/themes.ts` and provide `background`, `surface`, `border`, `foreground`, `muted`, `accent`, and `accentAlt` hex color tokens plus `dark` boolean polarity.
- Verify WCAG contrast for body text (`foreground` on `background` and `surface`) and muted labels.
- Add visual test coverage confirming themes render cleanly across both light and dark polarity.

---

## 19. GitHub Provider Guidelines

- All GitHub integrations live in `@devblocks/github` (`packages/github/src/`) and must use **native Web `fetch(url, options)`** (`Node >=20.11`, Workers, and browsers — no Axios, third-party GitHub SDKs, or external query frameworks).
- Enforce `AbortController` request timeouts, bounded response byte caps (`maxResponseBytes`), ETag/TTL caching, `X-GitHub-Api-Version: "2022-11-28"`, and strict Zod payload parsing.
- GraphQL queries requiring `Authorization` execute only server-side in `src/server/github-contributions.ts` using encrypted Cloudflare Durable Object sessions. Never expose OAuth secrets or bearer tokens in client state or `localStorage`.

### Testing GitHub API Changes Without Personal Credentials

All GitHub REST and GraphQL tests inject deterministic mock `fetch` handlers (`GithubProviderOptions.fetch`) and fake clocks (`now`):

```sh
npx vitest run packages/github src/server/github-contributions.test.ts src/server/github-auth-store.test.ts
```

Browser tests in `e2e/github-connection.spec.ts` intercept `https://api.github.com/**` and `/api/github/**` with Playwright route mocks so contributors never need a live GitHub App or personal access token.

---

## 20. CLI Contribution Guidelines

- Keep CLI command handlers in `packages/cli/src/` side-effect cleanly modularized via the `Io` abstraction (`packages/cli/src/output.ts`); never call `process.exit` outside `bin.ts`.
- All filesystem reads and writes must pass through `resolveInside`, `readSmallText`, and `writeText` in `packages/cli/src/fs-safe.ts` to block path traversal and symlink escapes.
- Keep `devblocks build` and `devblocks sync` strictly offline for installed components and snapshots.
- Verify standalone bundling via `npm run build:cli` and execution via `node packages/cli/dist/devblocks.mjs`.

---

## 21. Community Registry Contribution Guidelines

1. Start from [examples/community-registry/starter-preset/manifest.json](examples/community-registry/starter-preset/manifest.json) (for a `component-preset`) or [examples/community-registry/starter-composition/manifest.json](examples/community-registry/starter-composition/manifest.json) (for a `composition`).
2. Populate required metadata: `<namespace>.<slug>` `id`, matching `slug`, `name`, `description`, `author`, semver `version`, SPDX `license`, `category`, `keywords`, `docs`, `compatibility`, `defaultTheme`, `supportedThemes`, and `supportedExportFormats`.
3. Validate locally:

   ```sh
   npm run build:packages && npm run build:cli
   node packages/cli/dist/devblocks.mjs registry validate ./my-component
   ```

4. Open `/community/submit` in the local dev server (`npm run dev`) to inspect live validation feedback.
5. Read [docs/COMMUNITY_REGISTRY.md](docs/COMMUNITY_REGISTRY.md), [docs/REGISTRY_SPECIFICATION.md](docs/REGISTRY_SPECIFICATION.md), and [docs/REGISTRY_SECURITY.md](docs/REGISTRY_SECURITY.md) for schema rules, lockfile pinning (`devblocks.lock.json`), and SHA-256 index parity.

---

## 22. Security Guidelines

- Treat all community registry manifests, URLs, and GitHub API responses as untrusted input.
- Never execute remote JS/JSX, allow `javascript:`/`data:text/html` URLs, inject raw HTML/SVG strings, or send HTTP requests to loopback/private IP targets from registry fetchers.
- Never forward GitHub tokens or cookies to third-party registry hosts.
- Validate all CLI paths against project-root boundaries (`resolveInside`).

---

## 23. Asset and Font Licensing

- Every bundled font, icon, SVG, or package must use a clear OSI-approved or SIL Open Font License-compatible license documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- Do not add proprietary fonts, trademarked logos without attribution/permission, or unverified binary assets.
- Do not embed remote image/font CDNs inside `@devblocks/renderer-svg`.

---

## 24. Commit Conventions

Use concise, imperative commit messages with an optional scope:

```text
feat(github): add live GET /rate_limit endpoint and AbortController timeout
fix(header): prevent 768px horizontal overflow on tablet navigation
docs(readme): document CLI offline build and React usage
test(registry): add prototype pollution and SSRF manifest regression cases
```

Keep commits focused on a single logical change.

---

## 25. Branch Conventions

- Branch from an up-to-date `main` (never commit directly to `main` for multi-file features).
- Suggested prefixes: `feat/<topic>`, `fix/<topic>`, `docs/<topic>`, `refactor/<topic>`, `test/<topic>`, `chore/<topic>`.

---

## 26. Pull Request Process

1. Ensure all local checks pass before pushing:
   ```sh
   npx tsc --noEmit && npm run lint && npx prettier --check . && npm test && npm run build:packages && npm run build:cli && npm run build
   ```
2. Complete all sections of [.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md).
3. Include before/after screenshots for any UI or renderer visual changes (note clearly if Linux CI screenshot baselines require maintainer review).
4. Ensure CI workflows (`ci.yml`, `validate-registry.yml`, `codeql.yml`) report green.

---

## 27. Code Review Expectations

Maintainers review pull requests against:

- Strict package boundaries and dependency discipline.
- Zero regression across existing built-in components, themes, CLI commands, and offline behavior.
- Security posture (no raw HTML/SVG injection, path traversal, leaked credentials, or unsafe network fetches).
- Clean TypeScript types and automated test coverage for new code paths.
- Consistent documentation when public interfaces or commands change.

---

## 28. Documentation Standards

- Write clear, direct, accurate technical Markdown.
- Document only implemented commands, flags, endpoints, and schemas verified in code.
- Keep `README.md`, `CONTRIBUTING.md`, `PLAN.md`, and `docs/` synchronized whenever architecture or interfaces evolve.
- Distinguish clearly between local workspace fixtures (`examples/community-registry/`) and future hosted endpoints.

---

## 29. Code of Conduct

All contributors and maintainers follow the Contributor Covenant 2.1 standards in [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Be respectful, constructive, and collaborative across issues, pull requests, and reviews.

---

## 30. Support and Communication

- For usage questions and troubleshooting, check [SUPPORT.md](SUPPORT.md) and `docs/`.
- For bugs, feature requests, or component proposals, open the corresponding template in `.github/ISSUE_TEMPLATE/`.
- For security concerns, follow [SECURITY.md](SECURITY.md).
