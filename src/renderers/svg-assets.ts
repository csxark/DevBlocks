import interBold from "@fontsource/inter/files/inter-latin-700-normal.woff?url";
import interRegular from "@fontsource/inter/files/inter-latin-400-normal.woff?url";
import monoBold from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff?url";
import monoRegular from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff?url";
import layoutWasm from "satori/layout.wasm?url";
import type { BrowserAssetUrls } from "@devblocks/renderer-svg/browser";

/** Same-origin URLs Vite emits for the Latin font pack and Satori's layout.wasm. The renderer package fetches only these. */
export const svgAssetUrls: BrowserAssetUrls = {
  fonts: {
    "inter-latin-400-normal.woff": interRegular,
    "inter-latin-700-normal.woff": interBold,
    "jetbrains-mono-latin-400-normal.woff": monoRegular,
    "jetbrains-mono-latin-700-normal.woff": monoBold,
  },
  layoutWasm,
};
