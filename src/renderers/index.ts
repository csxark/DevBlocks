import {
  altText,
  renderMarkdown,
  renderReact,
  svgFilename,
  type ComponentConfiguration,
  type RegistryComponent,
  type ThemeDefinition,
} from "@devblocks/core";
import { svgRenderer } from "./svg-adapter";
import type { GitHubRenderer, ReactRenderer, RenderContext, Renderer } from "./types";

/** GitHub README adapter: static image references with readable alt text. No scripts, no React. */
export const githubRenderer: GitHubRenderer = {
  target: "github",
  label: "Markdown",
  language: "markdown",
  mime: "text/markdown",
  filename: () => "README.md",
  render: ({ component, config, theme, assetPath }) =>
    renderMarkdown(component, config, theme, assetPath),
};

/** Static usage code for @devblocks/react. Live React rendering uses the package itself (see ComponentPreview). */
export const reactRenderer: ReactRenderer = {
  target: "react",
  label: "React",
  language: "tsx",
  mime: "text/plain",
  filename: ({ component }) => `${component.meta.slug}.tsx`,
  render: ({ component, config, theme }) => renderReact(component, config, theme),
};

export const renderers: Renderer[] = [githubRenderer, svgRenderer, reactRenderer];

export interface ExportOutput {
  target: Renderer["target"];
  label: string;
  language: string;
  mime: string;
  filename: string;
  code: string;
}

/** Runs every renderer the component supports. `config` must already be resolved against the profile. */
export async function renderAll(
  component: RegistryComponent,
  config: ComponentConfiguration,
  theme: ThemeDefinition,
): Promise<ExportOutput[]> {
  const ctx: RenderContext = { component, config, theme };
  return Promise.all(
    renderers
      .filter((r) => component.meta.targets.includes(r.target))
      .map(async (r) => ({
        target: r.target,
        label: r.label,
        language: r.language,
        mime: r.mime,
        filename: r.filename(ctx),
        code: await r.render(ctx),
      })),
  );
}

export { svgRenderer, altText, renderMarkdown, svgFilename, renderReact };
export type { GitHubRenderer, ReactRenderer, RenderContext, Renderer, SVGRenderer } from "./types";
