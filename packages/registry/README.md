# @devblocks/registry

The built-in DevBlocks catalog: eight declarative component manifests (id, slug, version, category, property schema, defaults, themes, outputs, preview, docs, license, dependencies). Manifests contain no functions; profile bindings name a field from a closed list in `@devblocks/core`. Nothing is downloaded or executed from elsewhere.

```ts
import { registry, manifests, validateCatalog, resolveComponent } from "@devblocks/registry";

registry.length;                 // 8
manifests()[0];                  // plain JSON form
validateCatalog();               // {} when every manifest passes the core schema
resolveComponent("devblocks/skill-matrix")?.defaults;
```

Depends on `@devblocks/core`. ESM only, MIT. Not published to npm yet.
