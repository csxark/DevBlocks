# @devblocks/core

Platform-independent foundation of DevBlocks: component contracts (`ComponentManifest`), the developer profile schema, eight themes, validation, alt-text summaries and Markdown/React code helpers. No DOM, no Node APIs, no React. Runtime dependency: `zod`.

> Not published to npm yet. Inside the monorepo it is a workspace package; elsewhere install a tarball built with `npm run pack:check` or `npm pack`.

```ts
import {
  emptyProfile,
  getTheme,
  parseProfile,
  resolveConfig,
  validateConfig,
} from "@devblocks/core";
import { getComponent } from "@devblocks/registry";

const hero = getComponent("profile-hero")!;
const profile = { ...emptyProfile, displayName: "Ada", username: "ada" };
const config = resolveConfig(hero, { background: "bar" }, profile); // defaults + profile + overrides
console.log(validateConfig(hero, config), getTheme("nord").tokens.accent);
```

ESM only. TypeScript declarations included. MIT.
