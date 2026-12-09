# CLI architecture

## Packages

The CLI (`packages/cli`) depends on `@devblocks/core`, `@devblocks/registry` and `@devblocks/renderer-svg` (Node adapters from `@devblocks/renderer-svg/node`). It never imports the website. The full package layout and dependency graph are in [PACKAGE_ARCHITECTURE.md](PACKAGE_ARCHITECTURE.md).

`npm run build:cli` bundles those packages plus commander, picocolors and zod into one `dist/devblocks.mjs`, and copies every bundled font (Latin, Cyrillic, Greek) and `layout.wasm` beside it, so the published CLI tarball has no runtime dependencies.

## Runtime separation

The engine (`renderToSvg` → `satoriRender`) uses no browser globals. It needs two environment inputs:

| Input         | Browser / worker                                  | Node / CLI / tests                                                  |
| ------------- | ------------------------------------------------- | ------------------------------------------------------------------- |
| Fonts         | `browserFontLoader` fetches same-origin woff URLs | `nodeFontLoader` reads `dist/fonts/` or `@fontsource/*`             |
| Layout engine | `browserLayoutLoader` fetches `layout.wasm` asset | `nodeLayoutLoader` reads `dist/layout.wasm` or `satori/layout.wasm` |

Browser-only modules: `renderers/svg/client.ts` (Worker), `workers/*`, `fonts/browser.ts`, `hooks/*`, `profile/store.ts` (localStorage), routes and components. `test/core-node.test.ts` imports `@devblocks/core` in a plain Node environment and renders.

## Same output on web and CLI

The CLI calls the same `renderToSvg(slug, overrides, profile, theme)` the web export calls, and names files with the shared `assetFileNames()`. A test builds a project with the CLI and compares every file byte-for-byte with `buildExport()` from the web app.

## Commands

`src/program.ts` defines the commander program; every action returns an exit code (no `process.exit`), so tests run the real parser in-process with a fake `Io`. `src/commands.ts` holds the commands, `src/output.ts` the reporter (quiet/verbose/json/colour), `src/bin.ts` the Node entry (TTY detection, readline prompts). `npm run build:cli` bundles everything into one self-contained `dist/devblocks.mjs` with Vite and copies fonts and `layout.wasm` beside it.

## Filesystem safety

- Every configured path goes through `resolveInside()`: relative only, no `..` escape, no drive letters, no NUL, and the nearest existing ancestor's real path must stay inside the project (symlink escape check).
- Reads refuse symlinks and files over 1 MB; writes are atomic (temp + rename), refuse to write through symlinks, and SVGs over 2 MB are rejected.
- `build` only overwrites files it recorded in `.devblocks-manifest.json`; `sync` edits only between markers and asks first.
- No network access, no tokens stored, no dynamic code loading.

## Registry resolution and config

`resolveComponent()` accepts a slug or `devblocks/<slug>` and only looks in the built-in registry. The config is a strict Zod schema (`DevBlocksProjectConfig`, version 1) with a migrations table keyed by old version; unknown future versions are refused. Property values are validated with the same `validateValue()` the playground uses.

## Future remote registries

A remote registry would provide manifests (data) only. Renderers must remain trusted code shipped with the CLI or reviewed packages; manifests would be schema-validated and pinned by hash before use. Not implemented.
