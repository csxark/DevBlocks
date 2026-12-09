# Packaging and release

Nothing has been published. All six packages keep `"private": true`, which makes `npm publish` refuse; it is removed only as the final release step.

## Packages

| Package                   | Version | Entry points                                                           | Runtime deps                            | Peer                 | Tarball (packed / unpacked) |
| ------------------------- | ------- | ---------------------------------------------------------------------- | --------------------------------------- | -------------------- | --------------------------- |
| `@devblocks/core`         | 0.1.0   | `.`                                                                    | zod                                     | —                    | 10.9 KB / 34.5 KB           |
| `@devblocks/registry`     | 0.1.0   | `.`                                                                    | core                                    | —                    | 7.2 KB / 24.8 KB            |
| `@devblocks/renderer-svg` | 0.1.0   | `.`, `./node`, `./browser`, `./data-url`, `./layout.wasm`, `./fonts/*` | core, registry, satori, fast-xml-parser | react ^18.2 \|\| ^19 | 364.8 KB / 734.7 KB         |
| `@devblocks/react`        | 0.1.0   | `.`, `./styles.css`                                                    | core, registry                          | react ^18.2 \|\| ^19 | 10.5 KB / 37.3 KB           |
| `@devblocks/cli`          | 0.1.0   | `bin: devblocks`                                                       | none (bundled)                          | —                    | 908.6 KB / 2.6 MB           |

All packages: ESM only (no CommonJS is built or promised), TypeScript declarations in `dist`, `engines.node >= 20.11`, MIT `LICENSE`, README, `files: ["dist", "README.md", "LICENSE"]`, `sideEffects: false` (react: `["*.css"]`). Bundled fonts (Inter, JetBrains Mono — SIL OFL 1.1) and Satori's `layout.wasm` (MPL-2.0 via Satori) ship inside `renderer-svg/dist` and next to the CLI bundle.

## Checks (`npm run pack:check`)

`scripts/pack-check.mjs` builds everything, runs `npm pack --dry-run` (fails on `src/`, tests, tsconfig, `.env` or missing LICENSE/README), packs real tarballs, and installs them with npm into temporary projects outside the repository — no workspace links:

- Node ESM: import core, read the registry and validate it, render an SVG using the tarball's own fonts and wasm, render Cyrillic with the optional pack, SSR the React components on React 19.
- TypeScript: `moduleResolution: NodeNext`, `strict`, `skipLibCheck: false` against the shipped `.d.ts`, including a rejected invalid prop value.
- Browser bundler: a Vite build of a small app importing `@devblocks/react`, its stylesheet and the browser adapters.
- React 18.2: all eight components SSR with the older peer.
- CLI tarball: `init`, `add`, `build` produce valid SVGs.

Last run: all checks passed. Results are written to `packages/pack-report.json`.

## Naming and ownership

`@devblocks/*` is provisional. Scope ownership on npm has **not** been confirmed; checking availability requires the owner's npm account (`npm access ls-packages devblocks` / creating the org). Until confirmed, the names stay and this is a release blocker. If another scope is chosen, rename in each `package.json`, `scripts/workspace-aliases.ts`, `tsconfig.json` paths, `packages/tsconfig.build.base.json` and the docs.

## Release process (future)

1. Owner confirms npm scope ownership and removes `"private": true` cleanly after completing all verification checks (repository metadata pointing to `https://github.com/csxark/DevBlocks` is already set).
2. On npmjs.com, configure each package as a **trusted publisher** for this GitHub repository and `.github/workflows/release.yml`. No long-lived npm token is created.
3. Create the GitHub environment `npm-release` with required reviewers; set repository variable `RELEASE_ENABLED=true`.
4. Bump versions together (all packages share one version; internal dependencies are pinned to it).
5. Remove `"private": true` in a reviewed pull request.
6. Run the **Release (manual)** workflow, typing `publish`. It re-runs tests and `pack-check`, waits for environment approval, then publishes with `--provenance` via OIDC. The workflow never triggers on push or tags.

## Remaining release blockers

- npm scope ownership unconfirmed.
- Repository URL not provided, so `repository`/`homepage`/`bugs` metadata is absent.
- `private: true` still set (intentional until the above are done).
- Visual baselines are Linux/Chromium-1217 specific; CI must pin the same image.
- Profile statistics and project metadata can use imported public REST snapshots; contribution calendars use an optional, explicitly imported GraphQL snapshot with a labelled sample fallback.
