/**
 * @devblocks/renderer-svg — the one Satori SVG engine used by the web app and the CLI.
 * Environment-agnostic: install loaders first (`@devblocks/renderer-svg/node` useNodeAssets(), or the
 * `/browser` adapters), then call renderToSvg().
 */
export {
  renderToSvg,
  renderComposition,
  findComponent,
  sanitizeConfig,
  clearSvgCache,
  svgCacheSize,
  RENDERER_VERSION,
  RENDERER_COMPAT_VERSION,
} from "./engine/render-to-svg.ts";
export { validateSvg, type SvgValidation } from "./engine/svg-validator.ts";
export {
  setFontLoader,
  hasFontLoader,
  loadFonts,
  FONT_FILES,
  BUNDLED_FONT_FILES,
  FONT_SANS,
  FONT_MONO,
  LATIN_PACK,
  CYRILLIC_PACK,
  GREEK_PACK,
  registerFontPack,
  unregisterFontPack,
  listFontPacks,
  analyzeCoverage,
  isEmoji,
  setEmojiProvider,
  type FontFile,
  type FontLoader,
  type FontPack,
  type FontCoverage,
  type EmojiProvider,
  type LoadedFont,
} from "./engine/font-manager.ts";
export type { CodepointRange } from "./fonts/ranges.ts";
export { setLayoutLoader, hasLayoutLoader, type LayoutLoader } from "./engine/layout-wasm.ts";
export { toSvgTheme, type SvgTheme } from "./engine/theme-adapter.ts";
export { resolveImage } from "./engine/asset-resolver.ts";
export { configHash, stableStringify } from "./engine/hash.ts";
export { svgRenderers } from "./components/index.ts";
export * from "./engine/errors.ts";
export type {
  SvgComponentRenderer,
  SvgRenderInput,
  SvgRenderResult,
} from "./types/renderer.types.ts";
export { svgDataUrl } from "./data-url.ts";
