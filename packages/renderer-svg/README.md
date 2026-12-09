# @devblocks/renderer-svg

The one Satori SVG engine behind the DevBlocks website and CLI. Deterministic, validated SVG (no scripts, no external references) for every registry component. Ships the Latin font pack (Inter + JetBrains Mono), optional Cyrillic and Greek packs, and Satori's `layout.wasm` in `dist/`.

## Node

```ts
import { getTheme, emptyProfile } from "@devblocks/core";
import { renderToSvg } from "@devblocks/renderer-svg";
import { useNodeAssets } from "@devblocks/renderer-svg/node";

useNodeAssets(); // fonts + layout.wasm from this package, never system fonts or the network
const { svg, fonts } = await renderToSvg(
  "profile-hero",
  { name: "Ada", username: "ada" },
  emptyProfile,
  getTheme("nord"),
);
```

## Browser

Pass same-origin URLs your bundler emits; the adapters fetch only those.

```ts
import { installRenderWorker } from "@devblocks/renderer-svg/browser";
installRenderWorker(self, {
  fonts: { "inter-latin-400-normal.woff": interUrl /* … */ },
  layoutWasm: wasmUrl,
});
```

Files are exported as `@devblocks/renderer-svg/layout.wasm` and `@devblocks/renderer-svg/fonts/<file>`.

## Fonts beyond Latin

`registerFontPack(CYRILLIC_PACK)` / `GREEK_PACK`, or your own pack with a local `load` (for example `localFontLoader({...})` from `/node`) for CJK. Packs load only when the text needs them. Characters no pack covers are left out and reported in `result.fonts.missing`. Emoji need `setEmojiProvider()` returning a local PNG data URL.

Peer: `react` (Satori elements). Depends on `@devblocks/core`, `@devblocks/registry`, `satori`, `fast-xml-parser`. ESM, MIT. Fonts: SIL OFL 1.1. Not published to npm yet.
