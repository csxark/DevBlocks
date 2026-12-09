# DevBlocks SVG rendering engine (Phase 2A)

Every registered component renders to a real SVG through [Satori](https://github.com/vercel/satori) (`satori@0.63`). The same output is shown in the playground's GitHub mode, on component pages (SVG tab) and written into exports.

## Architecture

The engine is the package `@devblocks/renderer-svg` (packages/renderer-svg). The website and CLI import it; there is no other SVG implementation.

```text
packages/renderer-svg/src/
  engine/
    render-to-svg.ts   renderToSvg(): resolve → sanitise → font coverage → cache → Satori → post-process → validate
    satori-engine.ts   Satori call with the selected font packs and the optional emoji provider
    font-manager.ts    font packs (LATIN/CYRILLIC/GREEK), registerFontPack(), analyzeCoverage(), loadFonts(), setEmojiProvider()
    layout-wasm.ts     setLayoutLoader(): Satori's yoga layout.wasm, shipped as its own file
    theme-adapter.ts   ThemeDefinition → SvgTheme
    asset-resolver.ts  the only image entry point (inline raster data URLs only)
    svg-validator.ts   XML parse + security rules
    hash.ts / errors.ts
  fonts/ranges.ts      code points each pack really covers (re-checked against cmap in tests)
  components/          one Satori renderer per registry component
  node/index.ts        useNodeAssets(), nodeFontLoader, nodeLayoutLoader, localFontLoader()
  browser/             createBrowserFontLoader(), createBrowserLayoutLoader(), installRenderWorker(), protocol
  data-url.ts          svgDataUrl() without pulling in Satori
src/renderers/         website glue: svg-assets.ts (Vite ?url), svg-worker.ts, svg-client.ts (worker + fallback), svg-engine.ts (lazy)
```

Component metadata, property schemas, defaults and profile bindings are manifests in `@devblocks/registry`. The SVG renderer only draws; it never declares properties.

## Rendering contract

```ts
renderToSvg(componentId, configuration, profile, theme): Promise<SvgRenderResult>
```

- `componentId`: registry id (`devblocks/profile-hero`) or slug.
- `configuration`: block overrides; defaults and profile bindings are applied inside (`resolveConfig`).
- Returns `{ svg, componentId, width, height, viewBox, theme, metadata: { engine, rendererVersion, componentVersion, hash, alt }, validation: { valid, svgErrors, issues } }`.
- `renderComposition(items, profile)` renders a list in order and returns a per-item `ok`/`error`.

Errors are typed (`error.code`):

| Code                    | When                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| `UNKNOWN_COMPONENT`     | no registry entry or no SVG renderer                                                      |
| `INVALID_CONFIGURATION` | a value has the wrong type (e.g. an object where a list is expected); `issues` lists them |
| `FONT_LOAD_FAILED`      | bundled fonts could not be read                                                           |
| `ENGINE_FAILED`         | Satori threw                                                                              |
| `UNSAFE_SVG`            | output failed validation (should never happen with trusted renderers)                     |

Bad formats (invalid URL, color or select option) and empty required fields do **not** stop rendering: they are reported in `validation.issues` and replaced by the default or the component's own fallback text.

## Registering a renderer

```tsx
// packages/renderer-svg/src/components/hello-card.tsx
import { str } from "@devblocks/core";
import type { SvgComponentRenderer } from "../types/renderer.types.ts";
import { Card } from "./primitives.tsx";

export const helloCardSvg: SvgComponentRenderer = {
  componentId: "devblocks/hello-card", // must match RegistryComponent.meta.id
  version: "1.0.0", // bump when output changes (cache key)
  width: () => 480,
  render: ({ config, theme: t }) => (
    <Card theme={t}>
      <div style={{ display: "flex", fontSize: 18, fontWeight: 700, color: t.accent }}>
        {str(config, "name") || "Hello"}
      </div>
    </Card>
  ),
};
```

Then add it to the array in `components/index.ts`, add the manifest to `@devblocks/registry` and the React view to `@devblocks/react` (`blockViews`). The test `has a Satori renderer for every registry component` fails until registry and renderer map agree, and the per-component test matrix picks it up automatically.

Rules for renderers: pure functions, no hooks, no browser APIs, inline styles only, every `div` uses `display: "flex"`, no CSS grid, no `color-mix()` (use `mix()` from the theme adapter), no CSS variables, explicit widths. Bundled fonts cover Latin only, so draw markers (dots, bullets) as shapes rather than symbol characters.

## Themes

`toSvgTheme()` maps all eight `ThemeDefinition`s: background, surface, border, text, muted text, accent, secondary accent, a readable on-accent color, typography (base size, heading weight), card padding, gap, radius, border width and shadow. Renderers read only `SvgTheme`, so no theme color is hard-coded. Component-level accent overrides (profile hero `accent`) go through the same adapter. Tests assert each component's eight themed outputs are all different and contain the theme background.

## Fonts

| Family         | Weights  | Package                                           | License                                                          |
| -------------- | -------- | ------------------------------------------------- | ---------------------------------------------------------------- |
| Inter          | 400, 700 | `@fontsource/inter` (latin subset, WOFF)          | SIL Open Font License 1.1 — © The Inter Project Authors          |
| JetBrains Mono | 400, 700 | `@fontsource/jetbrains-mono` (latin subset, WOFF) | SIL Open Font License 1.1 — © The JetBrains Mono Project Authors |

Satori converts text to glyph outlines, so exported SVGs look the same everywhere and contain no font references. Nothing is fetched from font CDNs or read from system fonts.

### Font packs and fallback

| Pack       | Files                                                      | Registered | Covers                                                    |
| ---------- | ---------------------------------------------------------- | ---------- | --------------------------------------------------------- |
| `latin`    | Inter 400/700 latin, JetBrains Mono 400/700 latin (115 KB) | always     | Basic Latin, Latin-1, common punctuation (`LATIN_RANGES`) |
| `cyrillic` | Inter 400/700 cyrillic (~20 KB)                            | opt-in     | U+0400–045F and a few extras                              |
| `greek`    | Inter 400/700 greek (~20 KB)                               | opt-in     | Greek and Coptic                                          |
| your own   | any local font files via `pack.load`                       | opt-in     | whatever ranges you declare                               |

`renderToSvg` collects the text in the resolved config, and `analyzeCoverage()` picks the registered packs that cover it; packs load only when needed and are part of the cache key. Characters no pack covers (for example CJK without a CJK pack) are left out of the drawing and listed in `result.fonts.missing`; the text still appears in `<title>`. Emoji are drawn only when an app sets `setEmojiProvider()` returning a local PNG/JPEG/WebP/GIF data URL (passed to Satori's `loadAdditionalAsset`); nothing is fetched remotely. Large families (Noto CJK, emoji sets) are deliberately not bundled — supply them as a custom pack from local files (`localFontLoader` in Node, your own same-origin URLs in the browser).

Coverage is validated, not assumed: `test/font-coverage.test.ts` parses each WOFF's `cmap` table and fails if a declared code point has no glyph in any file of the pack (this caught four code points JetBrains Mono lacks). Box-drawing and symbol glyphs such as ★ ▸ ● ↗ are **not** in any bundled pack.

## Security

- Only registered renderer functions produce SVG; component properties are text and are never parsed as markup. Satori turns text into paths, and the `<title>`/`aria-label` are XML-escaped.
- `validateSvg()` parses the output with `fast-xml-parser` and rejects: malformed XML, DOCTYPE/entities, a non-`<svg>` root, missing namespace, non-positive width/height/viewBox, elements outside an allow-list (so `<script>`, `<foreignObject>`, HTML), `on*` attributes, `javascript:` URLs, `href`s other than `#id` or inline PNG/JPEG/GIF/WebP data, and `url()` values that are not `#id` references.
- `resolveImage()` accepts only inline raster data URLs under ~150 KB. Remote avatar URLs are not fetched and render as initials. There is no image proxy.

## Determinism and caching

No randomness or remote fetching. Without an imported calendar, contribution cells come from a hash of the username and are labelled “sample pattern.” An imported normalized calendar is rendered offline, mapped to the selected theme, and its freshness is shown. Satori ids are fixed per render. The engine caches results (LRU, 200) under `hash(rendererVersion, componentVersion, componentId, resolved config, full theme, relevant contribution calendar)`. The browser client also caches in-flight requests by request hash.

## Playground integration

`useSvgRender()` debounces edits (150 ms), keeps the previous image while the next renders, and drops results from superseded requests. Rendering runs in a module Web Worker; if workers are unavailable or the worker crashes, it falls back to the main thread. Exports load the engine lazily when the dialog opens. The React preview renders the real `@devblocks/react` components and is not affected by the SVG engine.

## Exports

`buildExport()` renders each block with `renderToSvg` and writes `assets/devblocks/<slug>.svg` (repeated components get `-2`, `-3`…), in composition order, with Markdown references like `![Ark Tandon — @csxark](./assets/devblocks/profile-hero.svg)`. The ZIP contains README.md, those SVGs, `DeveloperProfile.tsx` and `devblocks.json`.

## Tests

`src/test/svg-engine.test.ts` runs, for each of the eight components: defaults, custom properties, all eight themes, empty/missing values, long text, Unicode, wrong types, XML validity (parsed, not string-checked) and repeat-render stability. It also covers script/HTML injection, validator rejections, malformed XML, unsafe image data, cache invalidation, export/README/ZIP consistency and React-output independence.

## Not yet implemented

- GitHub profile statistics and project metadata may be rendered from an imported snapshot. Contribution cells remain a labelled sample unless a matching GraphQL calendar snapshot is explicitly imported.
- Remote avatars in SVGs (initials are shown instead).
- Bundled CJK or emoji fonts (supported through custom packs/providers, not shipped).
- Animation in SVG (the terminal cursor is static).
- CLI: the local CLI (`packages/cli`, see docs/CLI.md) reuses this engine through `useNodeAssets()` from `@devblocks/renderer-svg/node`. npm packages are not published.
