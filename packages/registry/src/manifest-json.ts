import { themes } from "@devblocks/core";
import type { ComponentManifest } from "@devblocks/core";

/** JSON form of a manifest: what `devblocks list --json` prints and what a future remote registry would serve. */
export interface ManifestJson {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  version: string;
  tags: string[];
  targets: string[];
  themes: string[];
  dependencies: string[];
  license: string;
  author: string;
  defaults: Record<string, unknown>;
  properties: {
    key: string;
    label: string;
    type: string;
    required: boolean;
    boundTo?: string;
    profileField?: string;
    options?: string[];
  }[];
  preview: { width: number; alt: string };
  summary: { title: string; subtitle?: string };
  docs: { usage: string; notes: string[] };
}

export function toManifestJson(c: ComponentManifest): ManifestJson {
  return {
    id: c.meta.id,
    slug: c.meta.slug,
    name: c.meta.name,
    description: c.meta.description,
    category: c.meta.category,
    version: c.meta.version,
    tags: c.meta.tags,
    targets: c.meta.targets,
    themes: c.themes === "all" ? themes.map((t) => t.id) : c.themes,
    dependencies: c.meta.dependencies,
    license: c.meta.license,
    author: c.meta.author,
    defaults: c.defaults,
    properties: c.properties.map((p) => ({
      key: p.key,
      label: p.label,
      type: p.type,
      required: !!p.required,
      ...(p.bind ? { boundTo: p.bind.label, profileField: p.bind.field } : {}),
      ...(p.options ? { options: p.options.map((o) => o.value) } : {}),
    })),
    preview: c.preview,
    summary: c.summary,
    docs: c.docs,
  };
}
