import type { ComponentConfiguration, RegistryComponent, ThemeDefinition } from "../types.ts";
import { summarize } from "../summary.ts";

/** GitHub README adapter: static image references with readable alt text. No scripts, no React. */
export function svgFilename(component: RegistryComponent, theme: ThemeDefinition) {
  return `${component.meta.slug}-${theme.id}.svg`;
}

/** Alt text for the exported image: the visible title and subtitle, falling back to the preview description. */
export function altText(component: RegistryComponent, config: ComponentConfiguration): string {
  const spec = summarize(component, config);
  const text = [spec.title.trim(), spec.subtitle.trim()].filter(Boolean).join(" — ");
  return (text || component.preview.alt).replace(/"/g, "'").replace(/[<>]/g, "");
}

/** Markdown image syntax with a relative path. `[`, `]` and newlines are removed from alt text. */
export function renderMarkdown(
  component: RegistryComponent,
  config: ComponentConfiguration,
  theme: ThemeDefinition,
  assetPath?: string,
): string {
  const src = assetPath ?? `./assets/devblocks/${svgFilename(component, theme)}`;
  const alt = altText(component, config)
    .replace(/[[\]\n\r]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return [
    `<!-- DevBlocks · ${component.meta.slug} · theme: ${theme.id} -->`,
    `![${alt}](${src.replace(/[()\s]/g, encodeURIComponent)})`,
  ].join("\n");
}
