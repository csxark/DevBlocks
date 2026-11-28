# @devblocks/react

The eight DevBlocks components as real React components: `ProfileHero`, `DeveloperStats`, `SkillMatrix`, `ProjectShowcase`, `ContributionTimeline`, `TerminalIntroduction`, `MaintainerCard`, `TechnologyStack`. Same property schema, profile bindings and themes as the CLI and website.

```tsx
import { ProfileHero, SkillMatrix } from "@devblocks/react";
import "@devblocks/react/styles.css"; // optional

export function Portfolio() {
  return (
    <>
      <ProfileHero name="Ada Lovelace" username="ada" theme="github-dark" />
      <SkillMatrix skills={["Python", "React", "TypeScript"]} theme="github-dark" />
    </>
  );
}
```

- `theme`: built-in id or a full `ThemeDefinition`. Tokens are exposed as `--db-*` CSS variables.
- `profile`: values bound properties fall back to.
- `className`, `style`, `id`, `aria-label` on the root `<section>`.
- No Tailwind or CSS-in-JS runtime. Works with SSR (`renderToString`, streaming).
- Peer: React 18.2 or 19. Stats and heatmap numbers are generated samples, not live GitHub data.

ESM, MIT. Not published to npm yet.
