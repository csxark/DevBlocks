# @devblocks/react

Real React components for the eight DevBlocks blocks. They read the same manifests (`@devblocks/registry`), profile bindings and themes (`@devblocks/core`) as the CLI and SVG renderer, so a configuration means the same thing everywhere. Visual output differs by environment by design: React renders HTML/CSS, the SVG renderer draws Satori paths.

## Install (while unpublished)

Inside this repository the package is a workspace package (`import ... from "@devblocks/react"` already resolves). In another project:

```sh
npm run build:packages
npm pack ./packages/core ./packages/registry ./packages/react
npm install ./devblocks-core-0.1.0.tgz ./devblocks-registry-0.1.0.tgz ./devblocks-react-0.1.0.tgz
```

`react` (18.2 or 19) is a peer dependency; the package never bundles its own React.

## Use

```tsx
import { ProfileHero, SkillMatrix, getTheme } from "@devblocks/react";
import "@devblocks/react/styles.css"; // optional

<ProfileHero name="Ada Lovelace" username="ada" theme="github-dark" />
<SkillMatrix skills={["TypeScript", "Rust"]} layout="pills" theme={{ ...getTheme("nord"), id: "brand" }} />
<ProfileHero profile={{ displayName: "Ada", username: "ada", tagline: "…" }} />  // bound props follow the profile
```

Shared props: `theme`, `profile`, `className`, `style`, `id`, `aria-label`. `DevBlock` renders any component from `slug` + `config` (the playground/CLI shape) and accepts `landmark={false}` inside buttons or links.

## Styling

Inline styles from theme tokens, plus CSS variables on the root: `--db-bg`, `--db-surface`, `--db-border`, `--db-fg`, `--db-muted`, `--db-accent`, `--db-accent-alt`, `--db-radius`, and font stacks `--db-font-sans` / `--db-font-mono`. Roots carry `db-block db-<slug>`. The optional stylesheet (all rules scoped to `.db-block`) adds focus rings, reduced-motion handling and phone padding. No Tailwind.

## Accessibility

Each block is a `<section>` named from its content (or `aria-label`). Avatars have alt text, links render only for valid http(s) URLs with `rel="noopener noreferrer"`, decorative glyphs are `aria-hidden`. There are no interactive controls besides links.

## SSR

No browser APIs during render. Tested with `renderToString` on React 19 (Vitest) and React 18.2 (tarball check).

## Tests

`packages/react/test/react.test.tsx` (SSR, props vs profile, custom themes, link safety, schema filtering), and the external consumer projects in `scripts/pack-check.mjs`. The website's `/react` page and the playground's React mode render the package itself.
