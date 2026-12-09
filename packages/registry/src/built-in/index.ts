import type { ComponentManifest } from "@devblocks/core";
import { registry } from "../catalog.ts";

/** Trusted built-in renderer slugs shipped inside @devblocks/react and @devblocks/renderer-svg. */
export const TRUSTED_RENDERER_SLUGS = [
  "profile-hero",
  "developer-stats",
  "skill-matrix",
  "project-showcase",
  "contribution-timeline",
  "terminal-intro",
  "maintainer-card",
  "tech-stack-grid",
] as const;

export type TrustedRendererSlug = (typeof TRUSTED_RENDERER_SLUGS)[number];

const TRUSTED_SET = new Set<string>(TRUSTED_RENDERER_SLUGS);

/** Canonicalizes a built-in renderer reference ("profile-hero" or "devblocks/profile-hero") to its slug, or returns null if untrusted. */
export function normalizeTrustedRendererId(idOrSlug: string): TrustedRendererSlug | null {
  const trimmed = idOrSlug.trim();
  const slug = trimmed.startsWith("devblocks/") ? trimmed.slice("devblocks/".length) : trimmed;
  return TRUSTED_SET.has(slug) ? (slug as TrustedRendererSlug) : null;
}

/** Resolves a trusted built-in component manifest from a slug or "devblocks/<slug>". Returns undefined for unknown renderers. */
export function resolveTrustedRenderer(idOrSlug: string): ComponentManifest | undefined {
  const slug = normalizeTrustedRendererId(idOrSlug);
  if (!slug) return undefined;
  return registry.find((c) => c.meta.slug === slug);
}

export function isTrustedRenderer(idOrSlug: string): boolean {
  return normalizeTrustedRendererId(idOrSlug) !== null;
}
