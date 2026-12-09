# Package architecture

DevBlocks is an npm workspace with six packages and one web application. Every package's source lives in its own folder; nothing re-exports the website's `src/`.

```text
packages/
  core/            @devblocks/core          types, themes, profile schema + fields, validation, summaries, Markdown/React code helpers
  registry/        @devblocks/registry      8 declarative manifests, catalog, search, JSON form, catalog validation
  renderer-svg/    @devblocks/renderer-svg  Satori engine, 8 SVG renderers, font packs, SVG validation, cache, /node and /browser adapters
  react/           @devblocks/react         8 React components, DevBlock, theme CSS variables, optional styles.css
  cli/             @devblocks/cli           commands, config, safe filesystem, README sync (bundled to one file)
src/                                       the website: routes, playground UI, profile store, worker glue, ZIP export
scripts/           build-packages.mjs, pack-check.mjs, bundle-report.mjs, workspace-aliases.ts
e2e/               Playwright tests and screenshot baselines
```

## Dependency graph

```text
                 @devblocks/core
                /       |        \
   @devblocks/registry  |         \
        |      \        |          \
        |   @devblocks/renderer-svg \
        |           |                \
  @devblocks/react  |                 \
        |           @devblocks/cli ----+  (core + registry + renderer-svg, bundled)
        |           |
        +-- website (core, registry, renderer-svg, react; never cli)
```

Enforced by `packages/core/test/boundaries.test.ts`: allowed `@devblocks/*` edges, every bare import declared in that package's `package.json`, no relative import leaving the package, no `@/` (website) import, Node built-ins only in `renderer-svg/src/node` and the CLI, no browser/Node globals in core and registry, and no cycles.

## Key decisions

- **Manifests are data.** `bind: { label, field }` names a field from the closed `ProfileField` list; the extraction code is `PROFILE_FIELDS` in core. Alt text comes from a `summary` template (`"{name|Your name}"`, `"[since {since}]"`). Nothing in the registry is executable.
- **One SVG engine.** Website worker, website main-thread fallback, ZIP export and CLI all call `renderToSvg` from `@devblocks/renderer-svg`. The 14 committed SVG baselines are byte-identical to Phase 2B.
- **Adapters, not globals.** The engine never fetches or reads files itself. `/node` reads `dist/fonts` and `dist/layout.wasm`; `/browser` fetches only URLs the app passes (the website passes Vite `?url` assets in `src/renderers/svg-assets.ts`).
- **Satori stays out of the main bundle.** UI imports `@devblocks/renderer-svg/data-url` and talks to the worker through `src/renderers/svg-client.ts`; the engine is only reached through dynamic `import("./svg-engine")`.
- **Source in development, dist when published.** `scripts/workspace-aliases.ts` (Vite, Vitest, CLI build) and `tsconfig.json` paths point `@devblocks/*` at package sources. Each package's `package.json` `exports` point at `dist/`, which `build-packages.mjs` compiles in dependency order against the _built_ declarations of its dependencies.

## Usage per package

```ts
// core
import { emptyProfile, resolveConfig, validateConfig } from "@devblocks/core";
// registry
import { registry, manifests, validateCatalog } from "@devblocks/registry";
// renderer (Node)
import { renderToSvg } from "@devblocks/renderer-svg";
import { useNodeAssets } from "@devblocks/renderer-svg/node";
// React
import { ProfileHero } from "@devblocks/react";
```

## Bundle budgets (measured, `npm run build && npm run bundle:report`)

| Asset                                     | Raw       | Gzip     | Brotli   | Budget (gzip) |
| ----------------------------------------- | --------- | -------- | -------- | ------------- |
| Main entry chunk                          | 457.5 KB  | 137.0 KB | 118.9 KB | 155 KB        |
| SVG worker                                | 1170.3 KB | 420.1 KB | 349.4 KB | 460 KB        |
| Lazy main-thread engine (fallback/export) | 1152.2 KB | 415.1 KB | 344.5 KB | 460 KB        |
| layout.wasm                               | 508.6 KB  | 206.1 KB | 152.2 KB | 215 KB        |
| Latin fonts (4 woff)                      | 115.0 KB  | 114.6 KB | 114.2 KB | 120 KB        |
| @devblocks/core dist JS                   | 18.0 KB   | 7.7 KB   | 6.5 KB   | 10 KB         |
| @devblocks/registry dist JS               | 18.2 KB   | 8.3 KB   | 7.0 KB   | 10 KB         |
| @devblocks/renderer-svg dist JS           | 50.0 KB   | 21.4 KB  | 18.2 KB  | 25 KB         |
| @devblocks/react dist JS                  | 21.5 KB   | 9.3 KB   | 7.9 KB   | 12 KB         |
| @devblocks/cli bundle                     | 1949.8 KB | 565.5 KB | 466.2 KB | 620 KB        |

Phase 2B worker: 1.21 MB raw / 431 KB gzip → now 1.17 MB / 420 KB. Satori appears once in the worker and once in the lazy main-thread chunk (a worker cannot share a chunk with the page); that duplicate is the documented exception. Tarball sizes are in `packages/pack-report.json`.
