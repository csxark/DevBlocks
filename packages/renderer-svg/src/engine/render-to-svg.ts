import { registry } from "@devblocks/registry";
import { altText, resolveConfig, validateValue, type ValidationIssue } from "@devblocks/core";
import type {
  ComponentConfiguration,
  DeveloperProfile,
  RegistryComponent,
  ThemeDefinition,
} from "@devblocks/core";
import { svgRenderers } from "../components/index.ts";
import type { SvgRenderResult } from "../types/renderer.types.ts";
import { InvalidConfigurationError, UnknownComponentError, UnsafeSvgError } from "./errors.ts";
import { configHash } from "./hash.ts";
import { analyzeCoverage, getEmojiProvider } from "./font-manager.ts";
import { satoriRender } from "./satori-engine.ts";
import { validateSvg } from "./svg-validator.ts";
import { toSvgTheme } from "./theme-adapter.ts";

/** Bump when the engine's shared output changes (fonts, post-processing). Part of every cache key. */
export const RENDERER_VERSION = "2a.2";
/** Semantic compatibility version declared by community registry manifests. */
export const RENDERER_COMPAT_VERSION = "0.1.0";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function findComponent(idOrSlug: string): RegistryComponent | undefined {
  return registry.find((c) => c.meta.id === idOrSlug || c.meta.slug === idOrSlug);
}

/**
 * Validates a resolved config. Wrong value types stop rendering (InvalidConfigurationError).
 * Bad formats (URL, color, option) and empty required values are reported and replaced by
 * the default or the component's own fallback, so one bad field never blanks the whole card.
 */
export function sanitizeConfig(
  component: RegistryComponent,
  config: ComponentConfiguration,
): { config: ComponentConfiguration; issues: ValidationIssue[] } {
  const out: ComponentConfiguration = { ...config };
  const issues: ValidationIssue[] = [];
  const fatal: ValidationIssue[] = [];
  for (const p of component.properties) {
    const issue = validateValue(p, out[p.key]);
    if (!issue) continue;
    issues.push(issue);
    if (
      issue.message.includes(" must be a ") &&
      !issue.message.includes("full http(s) URL") &&
      !issue.message.includes("hex color")
    ) {
      fatal.push(issue);
      continue;
    }
    if (
      issue.severity === "error" &&
      out[p.key] !== undefined &&
      !issue.message.endsWith("is required.")
    ) {
      const d = component.defaults[p.key];
      if (d !== undefined) out[p.key] = d;
      else delete out[p.key];
    }
  }
  if (fatal.length) throw new InvalidConfigurationError(fatal);
  return { config: out, issues };
}

const cache = new Map<string, SvgRenderResult>();
const CACHE_LIMIT = 200;
export const clearSvgCache = () => cache.clear();
export const svgCacheSize = () => cache.size;

/**
 * The rendering contract: component id (or slug) + block configuration + profile + theme → validated SVG.
 * `configuration` may hold overrides only; defaults and profile bindings are applied here.
 */
export async function renderToSvg(
  componentId: string,
  configuration: ComponentConfiguration,
  profile: DeveloperProfile,
  theme: ThemeDefinition,
): Promise<SvgRenderResult> {
  const component = findComponent(componentId);
  const renderer = component && svgRenderers.get(component.meta.id);
  if (!component || !renderer) throw new UnknownComponentError(componentId);

  const { config, issues } = sanitizeConfig(
    component,
    resolveConfig(component, configuration, profile),
  );
  const text = Object.values(config)
    .flatMap((v) => (Array.isArray(v) ? v : typeof v === "string" ? [v] : []))
    .join("\n");
  const coverage = analyzeCoverage(text, { emoji: !!getEmojiProvider() });
  const extra =
    coverage.packs.length > 1 || coverage.emoji.length
      ? { packs: coverage.packs, emoji: coverage.emoji.length > 0 }
      : {};
  const contributionCalendar =
    component.meta.slug === "contribution-timeline"
      ? profile.githubContributionCalendar
      : undefined;
  const key = configHash({
    v: RENDERER_VERSION,
    rv: renderer.version,
    id: component.meta.id,
    config,
    theme,
    contributionCalendar,
    ...extra,
  });
  const hit = cache.get(key);
  if (hit) return hit;

  const accent = renderer.accent?.(config);
  const svgTheme = toSvgTheme(theme, accent);
  const width = renderer.width(config);
  const raw = await satoriRender(
    renderer.render({
      config,
      theme: svgTheme,
      ...(component.meta.slug === "contribution-timeline" ? { profile } : {}),
    }),
    width,
    coverage.packs,
  );

  const calendar =
    contributionCalendar?.username.toLowerCase() === String(config["username"] ?? "").toLowerCase()
      ? contributionCalendar
      : undefined;
  const alt =
    component.meta.slug === "contribution-timeline" && calendar
      ? `${String(config["username"] ?? "Developer")} GitHub contribution calendar for the last ${String(config["weeks"] ?? 26)} weeks: ${calendar.totalContributions} contributions, ${calendar.status} data retrieved ${calendar.fetchedAt}.`
      : altText(component, config);
  const svg = raw.replace(
    /^<svg([^>]*)>/,
    `<svg$1 role="img" aria-label="${esc(alt)}"><title>${esc(alt)}</title>`,
  );
  const check = validateSvg(svg);
  if (!check.valid) throw new UnsafeSvgError(check.errors);

  const result: SvgRenderResult = {
    svg,
    componentId: component.meta.id,
    width: check.width,
    height: check.height,
    viewBox: check.viewBox,
    theme: theme.id,
    metadata: {
      engine: "satori",
      rendererVersion: RENDERER_VERSION,
      componentVersion: renderer.version,
      hash: key,
      alt,
    },
    fonts: coverage,
    validation: { valid: issues.every((i) => i.severity !== "error"), svgErrors: [], issues },
  };
  cache.set(key, result);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
  return result;
}

/** Renders several blocks in order. Failures are returned per block instead of aborting the batch. */
export async function renderComposition(
  items: { componentId: string; configuration: ComponentConfiguration; theme: ThemeDefinition }[],
  profile: DeveloperProfile,
) {
  const out: ({ ok: true; result: SvgRenderResult } | { ok: false; error: unknown })[] = [];
  for (const i of items) {
    try {
      out.push({
        ok: true,
        result: await renderToSvg(i.componentId, i.configuration, profile, i.theme),
      });
    } catch (error) {
      out.push({ ok: false, error });
    }
  }
  return out;
}
