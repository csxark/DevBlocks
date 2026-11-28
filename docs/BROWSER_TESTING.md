# Browser testing

Three layers, all kept:

1. **Unit / jsdom (Vitest)** — `bun run test` (`--maxWorkers=2` recommended). Engine, registry, CLI, React SSR, font coverage, package boundaries, simulated worker and hook behaviour, 14 SVG markup baselines.
2. **Real Chromium E2E (Playwright)** — `bun run test:e2e`. Uses the dev server on `http://localhost:8080` (started automatically if not running; set `E2E_BASE_URL` to test another deployment).
3. **Pixel baselines (Playwright `toHaveScreenshot`)** — `e2e/visual.spec.ts`, images in `e2e/__screenshots__/`.

## Scenarios

| Spec | Covers |
| --- | --- |
| `registry.spec.ts` | search, category filter, sort, open detail page, metadata |
| `playground.spec.ts` | edit tagline + name → new SVG and alt text, switch to Dracula, GitHub/React/Mobile modes, duplicate, reorder, save as a named composition, reload and persistence |
| `rendering.spec.ts` | the module worker starts, `layout.wasm` is fetched as its own file, SVG displayed; fallback to the main thread when the worker fails; rapid edits → only the last result shown |
| `export.spec.ts` | README + SVG tabs, ZIP download, unzipped README uses `./assets/devblocks/*.svg`, SVGs valid with `<title>`, React and JSON files present |
| `responsive.spec.ts` | 360×800, 390×844, 430×932, 768×1024, 1024×768, 1280×800, 1440×900: no horizontal overflow on landing, registry, React page and playground; mobile panel tabs reachable; controls ≥ 32 px; preview fits |
| `github-connection.spec.ts` | mocked public profile/repository retrieval, preview and selection, safe import, manual tagline preservation, refresh, disconnect, 404 and 429 states |
| `visual.spec.ts` | 12 baselines: landing desktop/mobile, registry desktop/mobile, component details, playground desktop/mobile, GitHub preview, React preview, themes, export modal, profile |

Text in Satori SVGs is drawn as paths, so tests check SVG changes and accessible names (`alt`/`<title>`) rather than searching for text inside the SVG.

## Environment

- `@playwright/test` 1.59.0 with its matching Chromium build (revision 1217). Baselines were generated on Linux x64, headless Chromium, `colorScheme: dark`, `reducedMotion: reduce`, 1280×800 unless the test sets another size.
- Pin the same Playwright version, OS image and fonts in CI (for example the `mcr.microsoft.com/playwright:v1.59.0-noble` image); a different OS renders text differently and baselines will fail.
- Thresholds: `maxDiffPixelRatio 0.01`, per-pixel `threshold 0.2`, animations disabled, caret hidden.

## Updating baselines

Baselines are never approved automatically.

1. Run `bun run test:e2e e2e/visual.spec.ts` and open `playwright-report/index.html` to inspect the expected/actual/diff images.
2. If the change is intended, take "before" screenshots from the report, then run `bun run test:e2e e2e/visual.spec.ts --update-snapshots`.
3. Review every changed PNG in the pull request diff; a second person approves visual changes.
4. Commit the new PNGs together with the UI change that caused them.

## Last run

All 24 Playwright tests passed in Chromium (6 behaviour, 7 responsive, 11 visual tests producing 12 screenshots) after this phase's changes. Two real defects were caught and fixed while writing them: the landing and React pages overflowed horizontally on phones.
