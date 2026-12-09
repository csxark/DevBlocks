import type { RendererConfig } from "@devblocks/core";

/** Every component: Markdown image reference, Satori-rendered SVG, real @devblocks/react component. */
export const TEMPLATE_RENDERERS: RendererConfig = {
  github: "static-image",
  svg: "satori",
  react: "component",
};
