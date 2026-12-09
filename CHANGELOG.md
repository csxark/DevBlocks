# Changelog

All notable changes to DevBlocks will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Modular native Fetch GitHub client architecture in `@devblocks/github` (`client/`, `rest/`, `graphql/`, `schemas/`, `normalization/`, `cache/`, `types/`) including live `GET /rate_limit`, `AbortController` timeouts, and response byte size bounds.
- Community Component Registry (`@devblocks/registry` declarative preset and composition schemas, SHA-256 integrity checks, compatibility evaluator, lockfile pinning in `devblocks.lock.json`, `/community` gallery, `/community/:artifactId`, `/community/submit`, and CLI `registry`/`search`/`inspect`/`update` commands).
- Standard open-source governance documentation (`CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`, `THIRD_PARTY_NOTICES.md`, `LICENSE.md`, `PLAN.md`) and GitHub issue/PR templates plus contributor workflows.
- Canonical Linux Playwright Chromium CI configuration (`.github/workflows/ci.yml`), registry validation workflow (`.github/workflows/validate-registry.yml`), CodeQL static analysis (`.github/workflows/codeql.yml`), and safe community engagement automation (`.github/workflows/community-engagement.yml`).

### Changed

- Migrated frontend routing and URL state management completely to **React Router v7** (`react-router`) with standard Vite (`@vitejs/plugin-react`, Tailwind CSS v4) and native Cloudflare Workers `Request`/`Response` handling (`src/server.ts`).
- Replaced bespoke bundle wrappers with native Vite static output (`dist/client/`) + Cloudflare Assets binding alongside `GITHUB_AUTH_STORE` Durable Object sessions.
- Rewrote `README.md` and `CONTRIBUTING.md` for external open-source contributors.

### Removed

- Removed all legacy builder branding, assets, error-reporting hooks, configurations, and build plugin dependencies.
- Removed all legacy routing, start, and query framework dependencies, generated route trees, Nitro adapters, and H3 error wrappers.
