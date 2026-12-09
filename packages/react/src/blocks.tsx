import type { ComponentType, CSSProperties } from "react";
import {
  getTheme,
  resolveConfig,
  emptyProfile,
  summarize,
  type ComponentConfiguration,
  type PropValue,
  type RenderProps,
  type ThemeDefinition,
} from "@devblocks/core";
import { getComponent } from "@devblocks/registry";
import { themeVars } from "./frame.tsx";
import type { BlockBaseProps } from "./props.ts";
import { ProfileHeroBlock } from "./components/profile-hero.tsx";
import { DeveloperStatsBlock } from "./components/developer-stats.tsx";
import { SkillMatrixBlock } from "./components/skill-matrix.tsx";
import { ProjectShowcaseBlock } from "./components/project-showcase.tsx";
import { ContributionTimelineBlock } from "./components/contribution-timeline.tsx";
import { TerminalIntroBlock } from "./components/terminal-intro.tsx";
import { MaintainerCardBlock } from "./components/maintainer-card.tsx";
import { TechStackGridBlock } from "./components/tech-stack-grid.tsx";

/** React view of each registry component, keyed by slug. Manifests stay in @devblocks/registry. */
export const blockViews: Readonly<Record<string, ComponentType<RenderProps>>> = {
  "profile-hero": ProfileHeroBlock,
  "developer-stats": DeveloperStatsBlock,
  "skill-matrix": SkillMatrixBlock,
  "project-showcase": ProjectShowcaseBlock,
  "contribution-timeline": ContributionTimelineBlock,
  "terminal-intro": TerminalIntroBlock,
  "maintainer-card": MaintainerCardBlock,
  "tech-stack-grid": TechStackGridBlock,
};

export const resolveTheme = (theme: string | ThemeDefinition | undefined): ThemeDefinition =>
  typeof theme === "object" && theme !== null ? theme : getTheme(theme ?? "github-dark");

const BASE_KEYS = new Set(["theme", "profile", "className", "style", "id", "aria-label"]);

/** Turns component props into a block configuration: only keys in the manifest's property schema, only valid value types. */
export function propsToConfig(
  slug: string,
  props: Record<string, unknown>,
): ComponentConfiguration {
  const manifest = getComponent(slug);
  const out: ComponentConfiguration = {};
  if (!manifest) return out;
  for (const p of manifest.properties) {
    if (BASE_KEYS.has(p.key)) continue;
    const v = props[p.key];
    if (
      typeof v === "string" ||
      typeof v === "number" ||
      typeof v === "boolean" ||
      (Array.isArray(v) && v.every((x) => typeof x === "string"))
    )
      out[p.key] = v as PropValue;
  }
  return out;
}

export interface DevBlockProps extends BlockBaseProps {
  /** Registry slug, e.g. "profile-hero". */
  slug: string;
  /** Block configuration (overrides). Bound properties missing here follow `profile`. */
  config?: ComponentConfiguration;
  /** Render the root as a labelled <section> region (default). Pass false when the block sits inside a button or link. */
  landmark?: boolean;
}

/**
 * Renders any built-in component from its slug and a configuration object — the same shape the
 * playground and CLI store. The named components (ProfileHero, …) are typed wrappers around this.
 */
export function DevBlock({
  slug,
  config = {},
  theme,
  profile,
  className,
  style,
  id,
  "aria-label": ariaLabel,
  landmark = true,
}: DevBlockProps) {
  const manifest = getComponent(slug);
  const View = blockViews[slug];
  if (!manifest || !View) return null;
  const t = resolveTheme(theme);
  const resolvedProfile = { ...emptyProfile, ...profile };
  const resolved = resolveConfig(manifest, config, resolvedProfile);
  const s = summarize(manifest, resolved);
  const calendar =
    slug === "contribution-timeline" &&
    resolvedProfile.githubContributionCalendar?.username.toLowerCase() ===
      String(resolved["username"] ?? "").toLowerCase()
      ? resolvedProfile.githubContributionCalendar
      : undefined;
  const label =
    ariaLabel ??
    (calendar
      ? `${String(resolved["username"] ?? "Developer")} GitHub contribution calendar: ${calendar.totalContributions} contributions, ${calendar.status} data retrieved ${calendar.fetchedAt}.`
      : [s.title, s.subtitle].filter(Boolean).join(" — ") || manifest.preview.alt);
  const Root = landmark ? "section" : "div";
  return (
    <Root
      id={id}
      {...(landmark ? { "aria-label": label } : {})}
      className={["db-block", `db-${slug}`, className].filter(Boolean).join(" ")}
      data-theme={t.id}
      style={
        {
          ...themeVars(t),
          width: "100%",
          minWidth: 0,
          maxWidth: manifest.preview.width,
          ...style,
        } as CSSProperties
      }
    >
      <View config={resolved} theme={t} profile={resolvedProfile} />
    </Root>
  );
}
