# Third-Party Notices

DevBlocks includes, bundles, or depends on the following open-source projects, WebAssembly modules, icons, and fonts verified against `package.json` and `node_modules/`.

## Bundled Fonts & Rendering Assets

- **Inter** (`@fontsource/inter`, bundled in `@devblocks/renderer-svg` and `@devblocks/cli` assets)
  - License: SIL Open Font License, Version 1.1 (`SIL OFL-1.1`)
  - Copyright: `Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter)`
- **JetBrains Mono** (`@fontsource/jetbrains-mono`, bundled in `@devblocks/renderer-svg` and `@devblocks/cli` assets)
  - License: SIL Open Font License, Version 1.1 (`SIL OFL-1.1`)
  - Copyright: `Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono)`
- **Satori & `layout.wasm`** (`satori@0.63.2`, bundled in SVG worker, engine fallback, and `@devblocks/cli`)
  - License: Mozilla Public License 2.0 (`MPL-2.0`)
  - Source: <https://github.com/vercel/satori>

## Icons

- **Lucide Icons** (`lucide-react@0.575.0`)
  - License: `ISC`
  - Source: <https://lucide.dev/>

## Core Runtime Dependencies

| Package                             | Version    | License | Role                                     |
| ----------------------------------- | ---------- | ------- | ---------------------------------------- |
| `react` / `react-dom`               | `^19.2.0`  | `MIT`   | UI and `@devblocks/react` rendering      |
| `react-router`                      | `^7.18.7`  | `MIT`   | Client routing and URL state             |
| `zod`                               | `^4.6.7`   | `MIT`   | Strict schema validation across packages |
| `fast-xml-parser`                   | `^5.12.1`  | `MIT`   | SVG output inspection and validation     |
| `fflate`                            | `^0.8.3`   | `MIT`   | Deterministic ZIP export bundles         |
| `commander`                         | `^15.1.0`  | `MIT`   | CLI argument parsing (`@devblocks/cli`)  |
| `picocolors`                        | `^1.1.1`   | `ISC`   | CLI terminal formatting                  |
| `tailwindcss` / `@tailwindcss/vite` | `^4.3.5`   | `MIT`   | Web application design system CSS        |
| `motion`                            | `^14.14.0` | `MIT`   | UI motion primitives                     |
| `sonner`                            | `^2.0.7`   | `MIT`   | Accessible toast notifications           |
| `cmdk`                              | `^1.1.1`   | `MIT`   | Command palette search UI                |

> When adding new third-party dependencies, fonts, icons, or assets, verify license compatibility first and update this notice file in the same pull request.
