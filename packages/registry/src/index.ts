/**
 * @devblocks/registry — the trusted, version-controlled catalog of built-in components.
 * Manifests are plain data validated against @devblocks/core; nothing here is downloaded or executed from elsewhere.
 */
import { themes, validateComponent, type ComponentManifest } from "@devblocks/core";
import { registry } from "./catalog.ts";
import { toManifestJson, type ManifestJson } from "./manifest-json.ts";

export { registry, categories, getComponent } from "./catalog.ts";
export { filterComponents, type SortKey } from "./query.ts";
export { mockStats } from "./manifests/developer-stats.ts";
export { TEMPLATE_RENDERERS } from "./spec.ts";
export { toManifestJson, type ManifestJson };

/** Plain JSON manifests of every built-in component. */
export const manifests = (): ManifestJson[] => registry.map(toManifestJson);

/** Looks up a built-in component by slug or namespaced id ("devblocks/profile-hero"). */
export function resolveComponent(idOrSlug: string): ComponentManifest | undefined {
  return registry.find((c) => c.meta.slug === idOrSlug || c.meta.id === idOrSlug);
}

export const supportsTheme = (c: ComponentManifest, themeId: string) => c.themes === "all" || c.themes.includes(themeId);

/** Validates every built-in manifest against the core schema. Returns problems keyed by component id. */
export function validateCatalog(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const c of registry) {
    const errors = validateComponent(c, themes).filter((i) => i.severity === "error").map((i) => i.message);
    if (errors.length) out[c.meta.id] = errors;
  }
  return out;
}
