# DevBlocks

Open-source developer-profile components, usable three ways from the same specifications, themes and profile data:

- **GitHub README** — the CLI renders SVGs and syncs your README ([docs/CLI.md](docs/CLI.md)).
- **React apps** — `@devblocks/react` ([docs/REACT_LIBRARY.md](docs/REACT_LIBRARY.md), [props](docs/REACT_COMPONENTS.md)).
- **Browser playground** — this website (`bun run dev`).

| Package | What it is |
| --- | --- |
| `@devblocks/core` | types, themes, profile schema, validation |
| `@devblocks/registry` | the eight component manifests |
| `@devblocks/renderer-svg` | the Satori SVG engine (Node + browser adapters, font packs) |
| `@devblocks/react` | eight React components |
| `@devblocks/cli` | `devblocks init/add/remove/list/validate/build/sync` |

None of them is published to npm yet. Inside the repository they are workspace packages; to try them elsewhere, see [docs/PACKAGING_AND_RELEASE.md](docs/PACKAGING_AND_RELEASE.md).

| Command | Does |
| --- | --- |
| `bun run test` | unit, SSR, boundary and font tests (Vitest) |
| `bun run test:e2e` | Chromium E2E + screenshot baselines ([docs/BROWSER_TESTING.md](docs/BROWSER_TESTING.md)) |
| `bun run build:packages` | build every package to `dist/` in dependency order |
| `bun run build:cli` | bundle the CLI |
| `bun run pack:check` | pack tarballs and test them in projects outside the repo |
| `bun run bundle:report` | raw/gzip/brotli sizes after `bun run build` |

Architecture: [docs/PACKAGE_ARCHITECTURE.md](docs/PACKAGE_ARCHITECTURE.md) · Engine: [docs/RENDERING_ENGINE.md](docs/RENDERING_ENGINE.md)

## About this Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
