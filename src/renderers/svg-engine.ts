import {
  hasFontLoader,
  hasLayoutLoader,
  setFontLoader,
  setLayoutLoader,
} from "@devblocks/renderer-svg";
import {
  createBrowserFontLoader,
  createBrowserLayoutLoader,
} from "@devblocks/renderer-svg/browser";
import { svgAssetUrls } from "./svg-assets";

/** Main-thread engine with browser loaders installed. Import lazily (dynamic import) so Satori stays out of the main bundle. */
export function installBrowserLoaders() {
  if (!hasFontLoader()) setFontLoader(createBrowserFontLoader(svgAssetUrls.fonts));
  if (!hasLayoutLoader()) setLayoutLoader(createBrowserLayoutLoader(svgAssetUrls.layoutWasm));
}
export * from "@devblocks/renderer-svg";
