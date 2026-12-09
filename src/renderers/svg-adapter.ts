import { emptyProfile, svgFilename } from "@devblocks/core";
import type { SVGRenderer } from "./types";

/** SVG target: the Satori engine, loaded on demand. `ctx.config` is already resolved, so the profile adds nothing. */
export const svgRenderer: SVGRenderer = {
  target: "svg",
  label: "SVG",
  language: "xml",
  mime: "image/svg+xml",
  filename: ({ component, theme }) => svgFilename(component, theme),
  render: async ({ component, config, theme }) => {
    const { renderToSvg, installBrowserLoaders } = await import("./svg-engine");
    installBrowserLoaders();
    return (await renderToSvg(component.meta.id, config, emptyProfile, theme)).svg;
  },
};
