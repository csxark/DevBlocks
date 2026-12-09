# DevBlocks

**Build beautiful developer profiles. One component at a time.**

An open-source component ecosystem for creating customizable GitHub READMEs and developer portfolios through reusable React components, deterministic SVG rendering, a visual playground and a standalone CLI.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js >= 20.11](https://img.shields.io/badge/Node.js-%3E%3D20.11-339933)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6)](https://www.typescriptlang.org/)

[Documentation](docs/PACKAGE_ARCHITECTURE.md) · [Getting Started](#quick-start) · [Contributing](CONTRIBUTING.md) · [Roadmap](PLAN.md) · [Security](SECURITY.md)

---

## Introduction

GitHub profile READMEs and developer portfolios share recurring building blocks: identity headers, statistics cards, skill matrices, project showcases, contribution timelines, and stack badges. Most existing solutions generate static, opinionated images from third-party hosted endpoints that break offline, hardcode styling, or mix untrusted templates into user repositories.

DevBlocks solves this by defining components once as typed, schema-validated specifications shared across every target:

- **Static GitHub READMEs** rendered locally into deterministic SVGs and synced into `README.md`.
- **Interactive React applications** rendered directly with `@devblocks/react` and CSS token variables.
- **Visual Playground & Registry** for composing blocks, customizing properties, previewing real Satori SVG output in a browser Web Worker, and exporting clean files or archives.
- **Declarative Community Ecosystem** where shareable component presets and compositions are pure JSON manifests validated against trusted built-in renderers without remote code execution.

> **Package Distribution Status:** DevBlocks packages live as local workspace packages under `packages/*` and are **not yet published to npm**. Local builds and tarball checks (`npm run build:packages`, `npm run pack:check`) run directly from this repository.

---

## Key Capabilities

### Implemented Capabilities

- **Visual Playground (`/playground`)**: Compose multiple blocks, edit typed properties in the inspector, duplicate/reorder blocks, switch themes globally or per block, undo/redo edits (`localStorage`), and preview React, GitHub Markdown + SVG, and mobile breakpoints live.
- **Built-in Component Registry (`/components`)**: Search, filter by category, inspect schemas and default props, and copy usage snippets across eight built-in components.
- **Community Registry Gallery (`/community`)**: Browse, search, and inspect schema-validated declarative `component-preset` and `composition` manifests (with bundled local examples under `examples/community-registry/` and configurable remote HTTPS registries).
- **React Component Library (`@devblocks/react`)**: All eight components implemented as accessible React components with zero runtime Tailwind dependency, `--db-*` CSS variables, and SSR support across React 18.2 and 19.
- **Deterministic Satori SVG Engine (`@devblocks/renderer-svg`)**: Renders the eight component specifications into validated SVGs in both browser Web Workers (with main-thread fallback) and Node.js using bundled Latin, Cyrillic, and Greek WOFF fonts plus `satori/layout.wasm`.
- **GitHub Markdown & ZIP Export**: Generates static SVG asset files alongside relative Markdown (`![alt](./devblocks/...)`) and ZIP archives.
- **Standalone CLI (`@devblocks/cli`)**: Bundles into a single self-contained executable (`packages/cli/dist/devblocks.mjs`) supporting `init`, `add`, `update`, `remove`, `list`, `search`, `inspect`, `validate`, `build`, `sync`, `github`, and `registry` subcommands.
- **Theme System**: Eight synchronized color and typography token sets applied identically across React and SVG renderers.
- **GitHub Public REST Integration (`@devblocks/github`)**: Native Fetch API client for `GET /users/{username}`, `GET /users/{username}/repos` (with `Link` pagination), `GET /users/{username}/events/public`, `GET /repos/{owner}/{repo}`, and `GET /rate_limit` with ETag caching, `AbortController` timeouts, response byte caps, and Zod schema validation.
- **GitHub GraphQL Contribution Calendar & Cloudflare Auth**: Authenticated server-side `POST https://api.github.com/graphql` contribution calendar retrieval behind an AES-GCM encrypted Cloudflare Durable Object (`GithubAuthStore`) session store.
- **Offline Snapshot Rendering**: Cached profile snapshots (`devblocks github fetch`) and lockfile-pinned community manifests (`devblocks.lock.json`) build and sync SVGs strictly offline without contacting external registries or APIs.

### Pending Operational / External Steps

- Public npm registry scope registration and package publication (see [PLAN.md](PLAN.md) Phase 5).
- Official remote community registry hosting URL confirmation (currently uses local examples and user-configured HTTPS endpoints).
- Live OAuth credentials configured in a deployed Cloudflare Workers environment and canonical Linux CI visual baseline review.

---

## Architecture

```mermaid
flowchart LR
  Core["@devblocks/core\nTypes, Themes, Validation, Profile Schema"]
  Registry["@devblocks/registry\n8 Built-in Manifests + Declarative Community Schemas"]
  Svg["@devblocks/renderer-svg\nSatori SVG Engine, Font Packs, Validator"]
  ReactPkg["@devblocks/react\n8 Accessible React Components + CSS Tokens"]
  Github["@devblocks/github\nNative Fetch REST & GraphQL Client + Snapshots"]
  Cli["@devblocks/cli\nStandalone Bundled CLI + Lockfile & Offline Sync"]
  Web["Web Application (React + Vite + React Router)\nPlayground, Registry, Community Gallery, Profile"]
  Worker["Cloudflare Worker (src/server.ts)\n/api/github/* + GithubAuthStore Durable Object"]
  CommReg["Community JSON Registries\nStatic HTTPS / Local Examples (No Remote JS)"]

  Registry --> Core
  Svg --> Core
  Svg --> Registry
  ReactPkg --> Core
  ReactPkg --> Registry
  Github --> Core
  Cli --> Core
  Cli --> Registry
  Cli --> Svg
  Cli --> Github
  Web --> Core
  Web --> Registry
  Web --> ReactPkg
  Web --> Svg
  Web --> Github
  Web --> Worker
  Cli -. HTTPS / Local .-> CommReg
  Web -. HTTPS / Local .-> CommReg
```

| Package                   | Path                                           | Responsibility                                                                                                                                            |
| ------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@devblocks/core`         | [packages/core](packages/core)                 | Core types, eight theme definitions, developer profile schema, configuration validation, static React/Markdown generators                                 |
| `@devblocks/registry`     | [packages/registry](packages/registry)         | Eight built-in manifests, declarative preset/composition Zod schemas, compatibility checks, security guards, SHA-256 verification, HTTPS discovery client |
| `@devblocks/renderer-svg` | [packages/renderer-svg](packages/renderer-svg) | Satori-powered SVG renderer, bundled Latin/Cyrillic/Greek font packs, `layout.wasm`, SVG sanitizer/validator, Node and browser worker adapters            |
| `@devblocks/react`        | [packages/react](packages/react)               | Eight SSR-compatible React components with inline theme tokens and `--db-*` CSS variables                                                                 |
| `@devblocks/github`       | [packages/github](packages/github)             | Modular native Fetch API REST and GraphQL client, ETag/TTL caching, `AbortController` timeouts, response byte caps, normalized snapshots                  |
| `@devblocks/cli`          | [packages/cli](packages/cli)                   | Single-file bundled CLI (`devblocks.mjs`) with offline README sync, community artifact installation, `devblocks.lock.json`, and path/symlink guards       |

---

## Component Library

All eight built-in components render consistently across `@devblocks/react` and `@devblocks/renderer-svg`:

| Component             | Slug                    | React Export           | Purpose                                                                           |
| --------------------- | ----------------------- | ---------------------- | --------------------------------------------------------------------------------- |
| Profile Hero          | `profile-hero`          | `ProfileHero`          | Identity header with name, handle, tagline, bio, avatar, and links                |
| Developer Stats       | `developer-stats`       | `DeveloperStats`       | Repositories, stars, followers, issues, and language summary card                 |
| Skill Matrix          | `skill-matrix`          | `SkillMatrix`          | Categorized or pill-styled list of skills and core competencies                   |
| Project Showcase      | `project-showcase`      | `ProjectShowcase`      | Featured repository card with description, tags, status, and URL                  |
| Contribution Timeline | `contribution-timeline` | `ContributionTimeline` | Contribution activity heatmap populated from validated snapshots                  |
| Terminal Introduction | `terminal-intro`        | `TerminalIntroduction` | Terminal-styled developer bio prompt with configurable command lines              |
| Maintainer Card       | `maintainer-card`       | `MaintainerCard`       | Open-source maintainer highlight listing maintained projects and sponsorship link |
| Technology Stack Grid | `tech-stack-grid`       | `TechnologyStack`      | Grouped frontend, backend, and tooling stack display                              |

Preview baselines are committed under [packages/renderer-svg/test/\_\_visual\_\_/](packages/renderer-svg/test/__visual__/) and browser screenshots under [e2e/\_\_screenshots\_\_/](e2e/__screenshots__/).

---

## Themes

All eight themes are defined in [packages/core/src/themes.ts](packages/core/src/themes.ts):

| ID                 | Name             | Mode  | Description                                                  |
| ------------------ | ---------------- | ----- | ------------------------------------------------------------ |
| `github-dark`      | GitHub Dark      | Dark  | Dimmed GitHub dark canvas (`#0d1117`)                        |
| `github-light`     | GitHub Light     | Light | Clean high-contrast README light theme (`#ffffff`)           |
| `dracula`          | Dracula          | Dark  | Purple-tinted dark palette (`#282a36`)                       |
| `nord`             | Nord             | Dark  | Arctic north-bluish palette (`#2e3440`)                      |
| `tokyo-night`      | Tokyo Night      | Dark  | Deep indigo dark with cool blue accents (`#1a1b26`)          |
| `catppuccin-mocha` | Catppuccin Mocha | Dark  | Warm pastel dark surface (`#1e1e2e`)                         |
| `one-dark`         | One Dark         | Dark  | Balanced classic dark slate (`#282c34`)                      |
| `cyberpunk`        | Cyberpunk        | Dark  | High-contrast black canvas with neon yellow/cyan (`#0a0a0f`) |

---

## Technology Stack

Verified directly against [package.json](package.json) and workspace manifests:

- **Frontend**: React 19, TypeScript 5.8, Vite 8, React Router 7, Tailwind CSS v4, Radix UI, Lucide Icons, Motion, Sonner, cmdk
- **Rendering & Graphics**: Satori 0.63 (`layout.wasm`), `@fontsource/inter`, `@fontsource/jetbrains-mono`, `fast-xml-parser`, `fflate`
- **Validation & CLI**: Zod 4, Commander 15, Picocolors
- **Backend & Storage**: Cloudflare Workers native `Request`/`Response` handlers, Web Fetch API, Web Crypto API (`AES-GCM`), Cloudflare SQLite-backed Durable Objects (`GithubAuthStore`)
- **Quality & Testing**: Vitest 4 (jsdom + Node), Testing Library, Playwright 1.59 (Chromium), ESLint 9, Prettier 3

---

## Installation

Requires **Node.js `>=20.11`** and **npm** (or a compatible npm workspace client). Because DevBlocks packages are not yet published to npm, install and build directly from the cloned workspace:

```sh
git clone https://github.com/csxark/DevBlocks.git
cd DevBlocks
npm ci
```

Start the local web application and API dev middleware on `http://localhost:8080`:

```sh
npm run dev
```

To test packages as real npm tarballs outside the repository:

```sh
npm run build:packages
npm run build:cli
npm run pack:check
```

---

## Quick Start

Build the packages and standalone CLI bundle, then initialize and render a local README profile:

```sh
npm run build:packages
npm run build:cli

mkdir my-profile && cd my-profile
node ../packages/cli/dist/devblocks.mjs init --defaults --username octocat --name "The Octocat"
node ../packages/cli/dist/devblocks.mjs add profile-hero --theme tokyo-night
node ../packages/cli/dist/devblocks.mjs add skill-matrix
node ../packages/cli/dist/devblocks.mjs validate
node ../packages/cli/dist/devblocks.mjs build
node ../packages/cli/dist/devblocks.mjs sync
```

Validate local community manifests or registry bundles:

```sh
node packages/cli/dist/devblocks.mjs registry validate ./examples/community-registry
node packages/cli/dist/devblocks.mjs registry validate ./examples/community-registry/starter-preset
```

See [docs/CLI.md](docs/CLI.md) and [docs/COMMUNITY_REGISTRY.md](docs/COMMUNITY_REGISTRY.md) for all CLI commands and options.

---

## React Usage

Inside this repository, workspace aliases resolve `@devblocks/*` automatically. For external React projects, install the packed tarballs for `@devblocks/core`, `@devblocks/registry`, and `@devblocks/react`:

```tsx
import { ProfileHero, SkillMatrix } from "@devblocks/react";
import "@devblocks/react/styles.css"; // optional focus/reduced-motion/mobile rules

export function DeveloperPortfolio() {
  return (
    <>
      <ProfileHero
        name="Ada Lovelace"
        username="ada"
        tagline="Analytical Engine pioneer"
        theme="github-dark"
      />
      <SkillMatrix
        skills={["TypeScript", "React", "Algorithms"]}
        layout="pills"
        theme="tokyo-night"
      />
    </>
  );
}
```

See [docs/REACT_LIBRARY.md](docs/REACT_LIBRARY.md) and [docs/REACT_COMPONENTS.md](docs/REACT_COMPONENTS.md) for full props tables and SSR notes.

---

## GitHub Integration

`@devblocks/github` connects via native `fetch(url, options)` against official GitHub endpoints (`GITHUB_API_VERSION = "2022-11-28"`):

- **Public REST (`https://api.github.com`)**: Fetches user profiles (`GET /users/{username}`), paginated repositories (`GET /users/{username}/repos`), single repository metadata (`GET /repos/{owner}/{repo}`), recent public events (`GET /users/{username}/events/public`), and live rate-limit quotas (`GET /rate_limit`). No OAuth token or login is required.
- **Contribution Calendar (`https://api.github.com/graphql`)**: Authenticated GraphQL `contributionsCollection` queries execute strictly server-side through the Cloudflare Worker (`/api/github/*`) using encrypted credentials stored in the `GithubAuthStore` Durable Object. OAuth tokens are never exposed to React components or `localStorage`.
- **Caching, Timeouts & Privacy**: REST calls enforce `AbortController` timeouts, 2 MB response size caps, ETag/`304` revalidation, in-flight deduplication, bounded retry backoff, and optional local browser/CLI snapshot persistence (`devblocks github fetch`). Manually edited profile fields are protected unless explicitly selected for import.

See [docs/GITHUB_INTEGRATION.md](docs/GITHUB_INTEGRATION.md), [docs/GITHUB_AUTHENTICATION.md](docs/GITHUB_AUTHENTICATION.md), and [docs/CLOUDFLARE_DEPLOYMENT.md](docs/CLOUDFLARE_DEPLOYMENT.md).

---

## Project Structure

```text
DevBlocks/
├── .github/
│   ├── ISSUE_TEMPLATE/          # Structured bug, feature, component & docs issue forms
│   ├── workflows/               # CI, registry validation, CodeQL & contributor greetings
│   └── PULL_REQUEST_TEMPLATE.md
├── docs/                        # Architecture, CLI, GitHub, SVG engine & registry specs
├── e2e/                         # Playwright Chromium end-to-end tests & pixel baselines
├── examples/
│   └── community-registry/      # Local offline example registry index & starter manifests
├── packages/
│   ├── core/                    # Core schemas, themes, validation & template generators
│   ├── registry/                # Built-in manifests, declarative registry schemas & HTTPS client
│   ├── renderer-svg/            # Satori SVG engine, font packs & Node/browser adapters
│   ├── react/                   # Eight accessible React components
│   ├── github/                  # Modular native Fetch GitHub REST & GraphQL client
│   └── cli/                     # Bundled standalone CLI & lockfile manager
├── public/                      # Static public favicon & robots.txt
├── scripts/                     # Build, tarball verification, bundle size & smoke scripts
├── src/
│   ├── application/             # React Router v7 route definitions, root layout & meta helpers
│   ├── community/               # Browser community registry cache & local installer store
│   ├── components/              # App UI chrome, playground, preview & profile editor
│   ├── routes/                  # Page views for /, /components, /community, /playground, /profile, /react, /themes, /docs
│   └── server/                  # Cloudflare Worker /api/github/* handler & GithubAuthStore DO
├── index.html                   # Vite application HTML shell
├── vite.config.ts               # Vite React, Tailwind v4, workspace aliases & local /api/github dev middleware
└── wrangler.jsonc               # Cloudflare Workers & Durable Objects configuration
```

---

## Testing

Run the full verification suite:

```sh
npx tsc --noEmit          # Strict TypeScript typechecking
npm run lint              # ESLint + Prettier rules across the workspace
npx prettier --check .    # Formatting verification
npm test                  # Vitest unit, security, boundary & SVG snapshot tests
npm run build:packages    # Build all @devblocks/* package dist/ outputs
npm run build:cli         # Build standalone CLI bundle
npm run build             # Production client build (dist/client/)
npm run test:e2e          # Playwright Chromium E2E & visual baseline checks
```

See [docs/BROWSER_TESTING.md](docs/BROWSER_TESTING.md) for Linux Docker visual-regression parity and Windows symlink test notes.

---

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening an issue or pull request. All participants agree to uphold [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

---

## Roadmap

See [PLAN.md](PLAN.md) for the complete milestone status (Phases 1 through 4A.1 implemented) and upcoming engineering roadmap (Phase 4B official registry hosting, Phase 4C expanded ecosystem, Phase 5 npm publication, and future provider integrations).

---

## License and Acknowledgments

- Licensed under the [MIT License](LICENSE) ([LICENSE.md](LICENSE.md)).
- Built with open-source software including [React](https://react.dev/), [React Router](https://reactrouter.com/), [Vite](https://vite.dev/), [Tailwind CSS](https://tailwindcss.com/), [Satori](https://github.com/vercel/satori), [Zod](https://zod.dev/), [Lucide Icons](https://lucide.dev/), [Inter](https://rsms.me/inter/), and [JetBrains Mono](https://www.jetbrains.com/lp/mono/). Full license texts and notices are documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Security

Review [SECURITY.md](SECURITY.md) for vulnerability disclosure guidelines and [docs/REGISTRY_SECURITY.md](docs/REGISTRY_SECURITY.md) for the community registry threat model. Do not report security vulnerabilities in public issues.
