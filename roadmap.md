# Roadmap
## Phase 2A (done)
- Satori SVG engine, worker rendering, validation, bundled fonts — see docs/RENDERING_ENGINE.md
## Phase 2B (done)
- Local CLI: init, add, remove, list, validate, build, sync — see docs/CLI.md
- Layout wasm shipped as a separate file (worker 1.90 MB → 1.21 MB)
## Phase 2C (done, unpublished)
- Sources physically in packages/core, registry, renderer-svg, react, cli; boundaries enforced by tests
- @devblocks/react: eight real components, SSR on React 18.2 and 19; /react page on the website
- Playwright Chromium E2E + 12 screenshot baselines; font packs (Latin default, Cyrillic/Greek opt-in, custom/emoji providers)
- Tarball installs verified outside the repo (bun run pack:check); manual OIDC release workflow, disabled
## Waiting on the owner
- Public repository URL for package metadata (asked)
- npm scope ownership for @devblocks before any publish
## Later
- Real GitHub sign-in and live statistics (replace sample data)
- Remote avatars in SVG exports; bundled CJK/emoji packs as separate optional packages
- Drag-and-drop reordering; community registries (manifests only)
