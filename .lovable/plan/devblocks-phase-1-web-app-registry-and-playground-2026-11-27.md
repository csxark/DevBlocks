# DevBlocks — Phase 1: Web app, registry and playground

A frontend-only app with no accounts, database or payments. Components, themes and exports come from typed local data, and the playground composition is saved in the browser.

## Visual direction (from the uploaded palette)
- Dark-first. Surfaces are near-black #000000, with panels and cards in deep slate #233D4D.
- Your palette uses orange #FE7F2D as the accent instead of the brief's violet. It is used sparingly, for main buttons, focus rings and the active state.
- The light theme uses #EAECF0 surfaces with slate text and the same orange accent.
- Type: Geist for text and Geist Mono for code. Thin borders, precise shadows, no glow or glassmorphism. Motion stays subtle.

## Pages
- `/` Landing: the hero with the given headline and buttons, plus a live mini Profile Hero whose theme changes as you click through it. Sections follow: showcase, how it works (3 steps), capabilities (registry, playground, exports, a future CLI), an example composition, open source, and a final call to action.
- `/components` Registry: search, category chips, sort (name, newest, popular) and a grid of cards. Each card shows a live thumbnail, category, format badges (SVG, MD, React) and Preview and Customize buttons. It includes empty and no-result states.
- `/components/$slug` Detail: a large preview, theme picker, inline property controls, an install command labelled "Proposed CLI — not yet published", Markdown, SVG and React tabs with copy and download, and metadata, dependencies and license.
- `/playground` Playground: three columns, collapsing to tabs on mobile.
  - Left: library search and categories, add a block, the current blocks.
  - Center: a toolbar with GitHub, React and Mobile modes, zoom and canvas width. GitHub mode shows the static output (image and Markdown style), not live React.
  - Right: an inspector built from each component's property schema. It has reset, duplicate, remove, theme, export and copy code.
- `/themes` Theme library: 8 themes with token swatches, and "Use in playground".
- `/docs` Docs landing: getting started, concepts (registry, schema, renderers), and the CLI roadmap marked as planned.
- Shared header: logo, nav, a search command palette (⌘K), a GitHub placeholder link, the theme toggle and a mobile menu. The site also has a footer.

## The 8 components
Profile Hero, Developer Stats Card, Skill Matrix, Project Showcase, Contribution Timeline, Terminal Introduction, Open-Source Maintainer Card, Technology Stack Grid. Each has a metadata file, a property schema, defaults and a React renderer that uses theme tokens.

## Technical details
- Stack: this project runs on TanStack Start, which takes the place of the brief's Vite and React Router setup and gives the same file-based routes. It uses Tailwind v4, shadcn, lucide, motion and sonner toasts. A lightweight syntax highlighter is used instead of Monaco to keep the bundle small.
- Structure:
  - `src/types` holds RegistryComponent, ComponentMetadata, ComponentProperty, ComponentConfiguration, ThemeDefinition, ExportTarget and DeveloperProfile.
  - `src/registry/components/<slug>/` holds meta, schema and render.tsx, and `src/registry/index.ts` is the registry.
  - `src/themes` holds the 8 ThemeDefinition token sets.
  - `src/renderers/{github,svg,react}`: deterministic template adapters that turn (component, config, theme) into a code string. The SVG output is hand-built per component, behind a single `renderSvg` interface, so Satori can replace it later.
  - `src/components/{layout,registry,playground,preview,editor}` and `src/hooks` (for example a playground store backed by localStorage, with SSR-safe reads).
- Routes are thin and compose the components above. Registry search, category and sort live in the URL.
- Inspector controls are generated from the property types: text, url, color, select, number, boolean, string list and theme.
- No backend, no secrets and no fake APIs. Every button works.
- Tests: registry search and filter logic, and the export adapters' output.
