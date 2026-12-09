# Codebase Cleanup Report

Date: 2026-12-09  
Branch: `main`  
Scope: Repository-wide dead code elimination, dependency reduction, cross-platform packaging verification (`scripts/pack-check.mjs`), workspace package dependency audits, and final closure verification.

---

## A. Executive Summary

The DevBlocks repository has been audited, cleaned, and verified end-to-end including full cross-platform tarball packaging (`npm run pack:check`):

- **33 dead files removed** (31 unused shadcn/ui components, `src/hooks/use-mobile.tsx`, and the unreferenced `docs/GITHUB_AUTH.md` stub).
- **Root production `dependencies` reduced by 46.4%** (`56` → `30`), pruning **69 packages** from `node_modules` and `package-lock.json`, plus removal of the unused `shell-quote` override.
- **Non-test source footprint reduced by 15.2% in file count and 13.6% in lines** (`211` → `179` files; `25,512` → `22,054` lines in `src/` and `packages/*/src/`).
- **All six workspace manifests independently audited**: zero unused direct, peer, or development dependencies exist in `@devblocks/core`, `@devblocks/github`, `@devblocks/registry`, `@devblocks/renderer-svg`, `@devblocks/react`, or `@devblocks/cli`.
- **Cross-platform packaging check fixed and passing on Windows**: fixed [scripts/pack-check.mjs](scripts/pack-check.mjs) to resolve JS binary entrypoints (`vite`, `typescript`, `npm-cli.js`, `@devblocks/cli`) without POSIX sh shims or shell invocations and replaced POSIX `find` with a Node recursive SVG walker. `npm run pack:check` now passes all six tarball and external consumer compatibility checks cleanly.
- **No regressions across functionality, builds, security, or tests**: TypeScript (strict + unused locals/params), Prettier, ESLint (`0` errors, `9` warnings), Vitest (`29/29` files; `287 passed | 2 skipped`), package builds, CLI build, web production build, CLI registry validation, and Playwright functional E2E (`22/22 passed`) all succeed after final changes.

---

## B. Removed Files

Every deleted file below was confirmed unreachable across all runtime entrypoints (`src/main.tsx`, `src/server.ts`, `src/renderers/svg-worker.ts`, CLI, workspace package exports, Vite/Vitest/ESLint/Playwright configs, tests, and scripts):

| Exact Path                              | Original Purpose                                                            | Why Unnecessary & Evidence Unused                                                   | Consolidated Elsewhere?                       |
| --------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------- |
| `src/components/ui/accordion.tsx`       | Unused shadcn/ui Accordion wrapper (`@radix-ui/react-accordion`)            | Zero imports across `src/`, `packages/`, `e2e/`, and `scripts/`                     | No — removed                                  |
| `src/components/ui/alert-dialog.tsx`    | Unused shadcn/ui AlertDialog wrapper (`@radix-ui/react-alert-dialog`)       | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/alert.tsx`           | Unused shadcn/ui Alert wrapper                                              | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/aspect-ratio.tsx`    | Unused shadcn/ui AspectRatio wrapper (`@radix-ui/react-aspect-ratio`)       | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/avatar.tsx`          | Unused shadcn/ui Avatar wrapper (`@radix-ui/react-avatar`)                  | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/breadcrumb.tsx`      | Unused shadcn/ui Breadcrumb wrapper                                         | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/calendar.tsx`        | Unused shadcn/ui Calendar wrapper (`react-day-picker`)                      | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/card.tsx`            | Unused shadcn/ui Card wrapper                                               | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/carousel.tsx`        | Unused shadcn/ui Carousel wrapper (`embla-carousel-react`)                  | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/chart.tsx`           | Unused shadcn/ui Recharts wrapper (`recharts`)                              | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/collapsible.tsx`     | Unused shadcn/ui Collapsible wrapper (`@radix-ui/react-collapsible`)        | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/context-menu.tsx`    | Unused shadcn/ui ContextMenu wrapper (`@radix-ui/react-context-menu`)       | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/drawer.tsx`          | Unused shadcn/ui Drawer wrapper (`vaul`)                                    | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/form.tsx`            | Unused shadcn/ui Form wrapper (`react-hook-form`)                           | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/hover-card.tsx`      | Unused shadcn/ui HoverCard wrapper (`@radix-ui/react-hover-card`)           | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/input-otp.tsx`       | Unused shadcn/ui OTP input wrapper (`input-otp`)                            | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/menubar.tsx`         | Unused shadcn/ui Menubar wrapper (`@radix-ui/react-menubar`)                | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/navigation-menu.tsx` | Unused shadcn/ui NavigationMenu wrapper (`@radix-ui/react-navigation-menu`) | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/pagination.tsx`      | Unused shadcn/ui Pagination wrapper                                         | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/popover.tsx`         | Unused shadcn/ui Popover wrapper (`@radix-ui/react-popover`)                | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/progress.tsx`        | Unused shadcn/ui Progress wrapper (`@radix-ui/react-progress`)              | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/radio-group.tsx`     | Unused shadcn/ui RadioGroup wrapper (`@radix-ui/react-radio-group`)         | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/resizable.tsx`       | Unused shadcn/ui Resizable wrapper (`react-resizable-panels`)               | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/scroll-area.tsx`     | Unused shadcn/ui ScrollArea wrapper (`@radix-ui/react-scroll-area`)         | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/separator.tsx`       | Unused shadcn/ui Separator wrapper (`@radix-ui/react-separator`)            | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/sidebar.tsx`         | Unused shadcn/ui Sidebar system                                             | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/skeleton.tsx`        | Unused shadcn/ui Skeleton placeholder                                       | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/table.tsx`           | Unused shadcn/ui Table primitive                                            | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/toggle-group.tsx`    | Unused shadcn/ui ToggleGroup wrapper (`@radix-ui/react-toggle-group`)       | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/toggle.tsx`          | Unused shadcn/ui Toggle wrapper (`@radix-ui/react-toggle`)                  | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/components/ui/tooltip.tsx`         | Unused shadcn/ui Tooltip wrapper (`@radix-ui/react-tooltip`)                | Zero imports anywhere in workspace                                                  | No — removed                                  |
| `src/hooks/use-mobile.tsx`              | Viewport hook used solely by `sidebar.tsx`                                  | Imported only by deleted `src/components/ui/sidebar.tsx`                            | No — removed                                  |
| `docs/GITHUB_AUTH.md`                   | 3-line pointer stub to `docs/GITHUB_AUTHENTICATION.md`                      | `git grep -n "GITHUB_AUTH.md"` returned zero matches across docs, code, and scripts | Superseded by `docs/GITHUB_AUTHENTICATION.md` |

The 15 actively used UI components in `src/components/ui/` (`badge.tsx`, `button.tsx`, `checkbox.tsx`, `command.tsx`, `dialog.tsx`, `dropdown-menu.tsx`, `input.tsx`, `label.tsx`, `select.tsx`, `sheet.tsx`, `slider.tsx`, `sonner.tsx`, `switch.tsx`, `tabs.tsx`, `textarea.tsx`) remain intact.

---

## C. Dependency Audit by Root & Workspace Package

### 1. Root & Per-Package Summary

| Manifest                                                         | Confirmed Active Dependencies                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Removed Dependencies                                                                             | Unresolved / Conditional Candidates                                                                                                                                                          |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Root (`package.json`)                                            | `30` runtime `dependencies` (`@fontsource/inter`, `@fontsource/jetbrains-mono`, `@radix-ui/react-{checkbox,dialog,dropdown-menu,label,select,slider,slot,switch,tabs}`, `@tailwindcss/vite`, `class-variance-authority`, `clsx`, `cmdk`, `commander`, `fast-xml-parser`, `fflate`, `lucide-react`, `motion`, `picocolors`, `react`, `react-dom`, `react-router`, `satori`, `sonner`, `tailwind-merge`, `tailwindcss`, `tw-animate-css`, `zod`), `20` `devDependencies`, `1` override (`rolldown`) | `26` runtime dependencies + `shell-quote` override (`69` pruned packages in `package-lock.json`) | None — every kept dependency verified in runtime, CLI bundle, tests, config, or build scripts                                                                                                |
| `@devblocks/core` (`packages/core/package.json`)                 | `dependencies`: `zod` (`^4.6.7`) — schema/profile validation across `core/src`                                                                                                                                                                                                                                                                                                                                                                                                                    | None (`0`)                                                                                       | None (`core/src/exports/react-code.ts` emits code snippets mentioning `@devblocks/react` as text only; no runtime import)                                                                    |
| `@devblocks/github` (`packages/github/package.json`)             | `dependencies`: `@devblocks/core` (`0.1.0`), `zod` (`^4.6.7`) — core profile types & API response schemas                                                                                                                                                                                                                                                                                                                                                                                         | None (`0`)                                                                                       | None                                                                                                                                                                                         |
| `@devblocks/registry` (`packages/registry/package.json`)         | `dependencies`: `@devblocks/core` (`0.1.0`), `zod` (`^4.6.7`) — manifest contracts & community manifest/index/lockfile validation                                                                                                                                                                                                                                                                                                                                                                 | None (`0`)                                                                                       | None                                                                                                                                                                                         |
| `@devblocks/renderer-svg` (`packages/renderer-svg/package.json`) | `dependencies`: `@devblocks/core` (`0.1.0`), `@devblocks/registry` (`0.1.0`), `satori` (`^0.63.2`), `fast-xml-parser` (`^5.12.1`); `peerDependencies`: `react` (`^18.2.0 \|\| ^19.0.0`)                                                                                                                                                                                                                                                                                                           | None (`0`)                                                                                       | Bundled `@fontsource/*` WOFFs & `layout.wasm` copied into `dist/` by `scripts/build-packages.mjs` — intentionally omitted from runtime `dependencies`                                        |
| `@devblocks/react` (`packages/react/package.json`)               | `dependencies`: `@devblocks/core` (`0.1.0`), `@devblocks/registry` (`0.1.0`); `peerDependencies`: `react` (`^18.2.0 \|\| ^19.0.0`)                                                                                                                                                                                                                                                                                                                                                                | None (`0`)                                                                                       | None                                                                                                                                                                                         |
| `@devblocks/cli` (`packages/cli/package.json`)                   | `devDependencies`: `@devblocks/core`, `@devblocks/github`, `@devblocks/registry`, `@devblocks/renderer-svg` (bundled via Vite SSR into single self-contained `dist/devblocks.mjs`)                                                                                                                                                                                                                                                                                                                | None (`0`)                                                                                       | `commander`, `picocolors`, and `zod` resolve from workspace root into the bundled binary so end-user installs require `0` runtime dependencies (`pack-check` installs tarball alone cleanly) |

### 2. Removed Root Dependencies Detail

| Package Name                      | Previous Location               | Reason for Removal                                                              | Consumer Confirmation               |
| --------------------------------- | ------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------- |
| `@hookform/resolvers`             | `package.json` → `dependencies` | Completely unimported across repository                                         | Zero imports                        |
| `date-fns`                        | `package.json` → `dependencies` | Completely unimported across repository                                         | Zero imports                        |
| `@radix-ui/react-accordion`       | `package.json` → `dependencies` | Imported only by deleted `accordion.tsx`                                        | Zero remaining consumers            |
| `@radix-ui/react-alert-dialog`    | `package.json` → `dependencies` | Imported only by deleted `alert-dialog.tsx`                                     | Zero remaining consumers            |
| `@radix-ui/react-aspect-ratio`    | `package.json` → `dependencies` | Imported only by deleted `aspect-ratio.tsx`                                     | Zero remaining consumers            |
| `@radix-ui/react-avatar`          | `package.json` → `dependencies` | Imported only by deleted `avatar.tsx`                                           | Zero remaining consumers            |
| `@radix-ui/react-collapsible`     | `package.json` → `dependencies` | Imported only by deleted `collapsible.tsx`                                      | Zero remaining consumers            |
| `@radix-ui/react-context-menu`    | `package.json` → `dependencies` | Imported only by deleted `context-menu.tsx`                                     | Zero remaining consumers            |
| `@radix-ui/react-hover-card`      | `package.json` → `dependencies` | Imported only by deleted `hover-card.tsx`                                       | Zero remaining consumers            |
| `@radix-ui/react-menubar`         | `package.json` → `dependencies` | Imported only by deleted `menubar.tsx`                                          | Zero remaining consumers            |
| `@radix-ui/react-navigation-menu` | `package.json` → `dependencies` | Imported only by deleted `navigation-menu.tsx`                                  | Zero remaining consumers            |
| `@radix-ui/react-popover`         | `package.json` → `dependencies` | Imported only by deleted `popover.tsx`                                          | Zero remaining consumers            |
| `@radix-ui/react-progress`        | `package.json` → `dependencies` | Imported only by deleted `progress.tsx`                                         | Zero remaining consumers            |
| `@radix-ui/react-radio-group`     | `package.json` → `dependencies` | Imported only by deleted `radio-group.tsx`                                      | Zero remaining consumers            |
| `@radix-ui/react-scroll-area`     | `package.json` → `dependencies` | Imported only by deleted `scroll-area.tsx`                                      | Zero remaining consumers            |
| `@radix-ui/react-separator`       | `package.json` → `dependencies` | Imported only by deleted `separator.tsx`                                        | Zero remaining consumers            |
| `@radix-ui/react-toggle`          | `package.json` → `dependencies` | Imported only by deleted `toggle.tsx`                                           | Zero remaining consumers            |
| `@radix-ui/react-toggle-group`    | `package.json` → `dependencies` | Imported only by deleted `toggle-group.tsx`                                     | Zero remaining consumers            |
| `@radix-ui/react-tooltip`         | `package.json` → `dependencies` | Imported only by deleted `tooltip.tsx`                                          | Zero remaining consumers            |
| `embla-carousel-react`            | `package.json` → `dependencies` | Imported only by deleted `carousel.tsx`                                         | Zero remaining consumers            |
| `input-otp`                       | `package.json` → `dependencies` | Imported only by deleted `input-otp.tsx`                                        | Zero remaining consumers            |
| `react-day-picker`                | `package.json` → `dependencies` | Imported only by deleted `calendar.tsx`                                         | Zero remaining consumers            |
| `react-hook-form`                 | `package.json` → `dependencies` | Imported only by deleted `form.tsx`                                             | Zero remaining consumers            |
| `react-resizable-panels`          | `package.json` → `dependencies` | Imported only by deleted `resizable.tsx`                                        | Zero remaining consumers            |
| `recharts`                        | `package.json` → `dependencies` | Imported only by deleted `chart.tsx`                                            | Zero remaining consumers            |
| `vaul`                            | `package.json` → `dependencies` | Imported only by deleted `drawer.tsx`                                           | Zero remaining consumers            |
| `shell-quote` (override)          | `package.json` → `overrides`    | `npm explain shell-quote` returned `No dependencies found matching shell-quote` | Zero transitive or direct consumers |

---

## D. Dead Code, Export & CSS Cleanup

- **`src/styles.css`**: Removed dead shadcn `--chart-1..5` and `--sidebar*` CSS variables from `@theme inline`, `:root`, and `.dark` (`-34` lines).
- **`src/hooks/use-color-mode.ts`**: Removed dead `colorModeScript` export and unexported `ColorMode`.
- **`src/server/github-contributions.ts`**: Removed unused `export type GithubAuthorizationAvailability = Availability;` alias.
- **`src/community/store.ts`**: Narrowed module-private storage keys and helpers (`COMMUNITY_REGISTRIES_KEY`, `COMMUNITY_INSTALLED_KEY`, `BrowserRegistrySource`, `InstalledCommunityArtifact`, `getInstalledCommunityManifest`) to internal visibility.
- **`packages/renderer-svg`**: Removed unused `Muted` in `src/components/primitives.tsx`; unexported internal-only `sampleLevel` (`src/components/contribution-timeline.tsx`), `MAX_INLINE_IMAGE_BYTES` (`src/engine/asset-resolver.ts`), and `isHex` (`src/engine/theme-adapter.ts`).

---

## E. Packaging Fix & Consumer Compatibility Verification

### 1. Root Cause & Fix for `npm run pack:check`

Previous execution on Windows failed with `ENOENT` on `node_modules/.bin/vite` because [scripts/pack-check.mjs](scripts/pack-check.mjs) invoked POSIX `.bin` wrapper paths directly with `execFileSync`, raw `"npm"` without Win32 `.cmd`/JS script resolution, and POSIX `find` (`find . -name *.svg ...`).

Applied minimal cross-platform changes in [scripts/pack-check.mjs](scripts/pack-check.mjs):

- Added `resolvePackageBin(pkgName, binName)` reading `bin` from `<pkg>/package.json` via `createRequire` so `vite` and `tsc` JS entrypoints run via `process.execPath` (`node`) on both Windows and Linux with `shell: false`.
- Invoked `npm` via `process.execPath` on `npm_execpath` (or sibling `npm-cli.js`), falling back cleanly only when absent.
- Verified `.bin/devblocks` (`.cmd` on Windows) exists after tarball install and executed `@devblocks/cli/dist/devblocks.mjs` directly via `process.execPath`.
- Replaced POSIX `find` with an asynchronous Node `readdir` recursive `.svg` walker skipping `node_modules`.

### 2. Tarball & External Consumer Verification (`packages/pack-report.json`)

| Package                   | Packed Files | Tarball Size (bytes) | Unpacked Size (bytes) | Verified Contents & Consumer Checks                                                                                                                                               |
| ------------------------- | ------------ | -------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@devblocks/core`         | `33`         | `14,841`             | `52,145`              | `dist/`, `README.md`, `LICENSE`, `package.json`; ESM runtime + `tsc --strict` NodeNext `.d.ts`                                                                                    |
| `@devblocks/github`       | `35`         | `15,612`             | `71,087`              | `dist/`, `README.md`, `LICENSE`, `package.json`; packed & validated via `npm pack --dry-run`                                                                                      |
| `@devblocks/registry`     | `49`         | `30,329`             | `142,961`             | `dist/`, `README.md`, `LICENSE`, `package.json`; ESM catalog + `validateCatalog()` + `.d.ts`                                                                                      |
| `@devblocks/renderer-svg` | `70`         | `377,043`            | `765,361`             | `dist/`, fonts (`woff`), `layout.wasm`, `./node`, `./browser`, `./data-url`, `README.md`, `LICENSE`; Cyrillic font pack & React 19 SSR (`11,833`-byte SVG)                        |
| `@devblocks/react`        | `30`         | `12,487`             | `45,888`              | `dist/`, `./styles.css`, `README.md`, `LICENSE`; React 19 SSR, React 18.2 SSR (all 8 components), strict `.d.ts` & Vite browser bundle                                            |
| `@devblocks/cli`          | `13`         | `966,965`            | `2,816,825`           | `dist/devblocks.mjs`, `dist/fonts/*`, `dist/layout.wasm`, `README.md`, `LICENSE`; installs standalone (`added 1 package in 819ms`) & executes `init`, `add skill-matrix`, `build` |

---

## F. Remaining Candidates (Intentionally Retained)

1. **`useNodeAssets` & `useNodeFonts`** (`packages/renderer-svg/src/node/index.ts`): Actively consumed by `scripts/pack-check.mjs` and `packages/renderer-svg/test/visual.test.ts`.
2. **`packages/core/src/types.ts` exports**: Part of `@devblocks/core`'s documented public API (`export * from "./types.ts"`).
3. **Internal package & web module exports consumed by tests or signatures**: e.g. `packages/cli/src/*.ts` test helpers, `FrameProps`, `techIcon`, `RenderErrorCode`, `DocumentMetaOptions`, `FieldBinding`, `Segment`, `ExportConfig`, `ExportAsset`, `ExportOutput`, `SvgRenderState`, `LIBRARY_KEY`, `PROFILE_KEY`.
4. **`--color-card-foreground`** in `src/styles.css`: Retained alongside `--card` / `--color-card` for complete Tailwind theme pairing.

---

## G. Before-and-After Metrics

| Metric                                                                | Before Cleanup                            | After Cleanup                             | Delta                    |
| --------------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------- | ------------------------ |
| Workspace files (`src/`, `packages/`, `docs/`, etc. excl. gitignored) | `379`                                     | `346` (excl. this report)                 | `-33` (`-8.7%`)          |
| Non-test source files (`src/` + `packages/*/src/`)                    | `211`                                     | `179`                                     | `-32` (`-15.2%`)         |
| Total non-test source lines (`src/` + `packages/*/src/`)              | `25,512`                                  | `22,054`                                  | `-3,458` (`-13.6%`)      |
| Unreachable non-test source files                                     | `32`                                      | `0`                                       | `-32`                    |
| Root `dependencies` count                                             | `56`                                      | `30`                                      | `-26` (`-46.4%`)         |
| Root `overrides` count                                                | `2`                                       | `1`                                       | `-1`                     |
| Root `devDependencies` count                                          | `20`                                      | `20`                                      | `0`                      |
| Workspace package deps (across all 6 manifests)                       | Clean (`0` unused)                        | Clean (`0` unused)                        | `0`                      |
| `package-lock.json` package entries (`npm install`)                   | `—`                                       | `471`                                     | `-69` packages pruned    |
| ESLint errors / warnings                                              | `0` errors / `13` warnings                | `0` errors / `9` warnings                 | `-4` warnings            |
| Vitest suite                                                          | `29/29` files (`287 passed \| 2 skipped`) | `29/29` files (`287 passed \| 2 skipped`) | Unchanged (`0` failures) |
| Functional Playwright E2E specs                                       | `22 / 22 passed`                          | `22 / 22 passed`                          | Unchanged (`0` failures) |
| External package check (`npm run pack:check`)                         | Failed on Win32 (`ENOENT`)                | Passed (`6/6` checks)                     | Fixed & verified         |

Largest built output files observed after final verification (`dist/client/assets/` and `packages/cli/dist/`):

- `packages/cli/dist/devblocks.mjs`: `2,136.02 kB` raw / `620.84 kB` gzip (`bundle:report`: `2,086.0 KB` KiB)
- `dist/client/assets/svg-worker-gz3qoKkT.js`: `1,202.81 kB` raw (`422.0 KB` KiB gzip)
- `dist/client/assets/render-to-svg-HxjqgtLE.js`: `1,181.58 kB` raw (`430.98 kB` gzip)
- `dist/client/assets/index-sMx75iK5.js`: `1,019.74 kB` raw (`313.18 kB` gzip)
- `dist/client/assets/layout-Bk2ZlN8S.wasm`: `520.76 kB` raw (`213.92 kB` gzip)

---

## H. Final Verification Results

All checks below ran after final code and packaging edits:

| Check                                        | Command                                                                                                                                                                               | Exit / Result                                                                                        |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Clean CI installation                        | `npm ci --no-audit --no-fund`                                                                                                                                                         | Exit `0` (`added 423 packages in 37s`)                                                               |
| Cross-platform package check                 | `npm run pack:check`                                                                                                                                                                  | Exit `0` (`6/6` external consumer & CLI checks passed)                                               |
| Prettier check                               | `npx prettier --check .`                                                                                                                                                              | Exit `0` (`All matched files use Prettier code style!`)                                              |
| ESLint check                                 | `npm run lint`                                                                                                                                                                        | Exit `0` (`0` errors, `9` `react-refresh` warnings)                                                  |
| TypeScript check                             | `npx tsc --noEmit`                                                                                                                                                                    | Exit `0`                                                                                             |
| Strict unused locals/params TypeScript check | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`                                                                                                                              | Exit `0`                                                                                             |
| Unit, security & boundary test suite         | `npx vitest run`                                                                                                                                                                      | Exit `0` (`29/29` files; `287 passed \| 2 skipped`)                                                  |
| Workspace package builds                     | `npm run build:packages`                                                                                                                                                              | Exit `0` (all 5 libraries built)                                                                     |
| Standalone CLI build                         | `npm run build:cli`                                                                                                                                                                   | Exit `0` (`2,136.02 kB` bundle)                                                                      |
| CLI community registry validation            | `node packages/cli/dist/devblocks.mjs registry validate` on `./examples/community-registry`, `starter-preset`, `starter-composition`                                                  | Exit `0` (`6` artifacts + 2 starter manifests)                                                       |
| Production web build & bundle report         | `npm run build` & `npm run bundle:report`                                                                                                                                             | Exit `0` (`1.57s` web build)                                                                         |
| Playwright functional E2E suite              | `npx playwright test e2e/community.spec.ts e2e/export.spec.ts e2e/github-connection.spec.ts e2e/playground.spec.ts e2e/registry.spec.ts e2e/rendering.spec.ts e2e/responsive.spec.ts` | Exit `0` (`22 passed (1.8m)`)                                                                        |
| Repository hygiene & zero-residue checks     | Lockfiles, tracked `dist/`, `e2e/__screenshots__/`, `git grep` residue scan, `git diff --check`                                                                                       | Only `package-lock.json`; `0` tracked build artifacts; baselines unchanged; `ZERO_MATCHES`; exit `0` |

---

## I. Platform Limitations & Outstanding External Release Gates

### Platform-Specific Limitations Observed on Windows Host

- **Symlink escape tests (`2 skipped`)**: Windows skips two symlink escape tests in `packages/cli/test/cli.test.ts` and `packages/cli/test/community.test.ts` due to OS `EPERM` symlink privileges without Developer Mode; Linux CI executes both assertions.
- **`actionlint`**: Not installed locally on this Windows workstation; YAML syntax for all 10 files in `.github/` was validated via PyYAML.
- **Canonical Linux visual regression (`e2e/visual.spec.ts`)**: Not run on Windows; baseline pixel comparison must execute under the Linux CI Chromium image specified in [docs/BROWSER_TESTING.md](docs/BROWSER_TESTING.md).

### Outstanding External Release Gates

- Run canonical Linux GitHub Actions CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)), including full symlink tests, `e2e/visual.spec.ts` baselines, and `actionlint`.
- Maintainer sign-off on preserving `npm` + `package-lock.json` vs restoring `bun`.
- External release configuration before publishing or deploying: legal review of MIT copyright attribution, Cloudflare GitHub OAuth credentials, and `@devblocks` npm scope / OIDC trusted publishing setup.

---

## J. Final Assessment

**Status: CLEANUP COMPLETE**

All cleanup edits, workspace manifest audits, cross-platform tarball packaging fixes, external consumer tests, builds, linters, type checks, unit tests, and functional Playwright E2E checks pass without regression.
