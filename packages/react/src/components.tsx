import { DevBlock } from "./blocks.tsx";
import type {
  ContributionTimelineProps,
  DeveloperStatsProps,
  MaintainerCardProps,
  ProfileHeroProps,
  ProjectShowcaseProps,
  SkillMatrixProps,
  TechnologyStackProps,
  TerminalIntroductionProps,
} from "./props.ts";

type Base = {
  theme?: unknown;
  profile?: unknown;
  className?: string;
  style?: unknown;
  id?: string;
  "aria-label"?: string;
};

function make<P extends Base>(slug: string, displayName: string) {
  function Component(props: P) {
    const {
      theme,
      profile,
      className,
      style,
      id,
      "aria-label": ariaLabel,
      ...rest
    } = props as P & Record<string, unknown>;
    return (
      <DevBlock
        slug={slug}
        config={
          Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) as never
        }
        {...(theme !== undefined ? { theme: theme as never } : {})}
        {...(profile !== undefined ? { profile: profile as never } : {})}
        {...(className !== undefined ? { className } : {})}
        {...(style !== undefined ? { style: style as never } : {})}
        {...(id !== undefined ? { id } : {})}
        {...(ariaLabel !== undefined ? { "aria-label": ariaLabel } : {})}
      />
    );
  }
  Component.displayName = displayName;
  return Component;
}

/** Avatar, name, handle, tagline, bio and links. */
export const ProfileHero = make<ProfileHeroProps>("profile-hero", "ProfileHero");
/** GitHub-style stats card (sample numbers derived from the username; not live data). */
export const DeveloperStats = make<DeveloperStatsProps>("developer-stats", "DeveloperStats");
/** Skills as a grid or pills. */
export const SkillMatrix = make<SkillMatrixProps>("skill-matrix", "SkillMatrix");
/** One project with description, status, tags and repository link. */
export const ProjectShowcase = make<ProjectShowcaseProps>("project-showcase", "ProjectShowcase");
/** Contribution heatmap (uses a matching imported calendar or a labelled sample fallback). */
export const ContributionTimeline = make<ContributionTimelineProps>(
  "contribution-timeline",
  "ContributionTimeline",
);
/** A terminal window introducing you. */
export const TerminalIntroduction = make<TerminalIntroductionProps>(
  "terminal-intro",
  "TerminalIntroduction",
);
/** Open-source maintainer card with optional sponsor link. */
export const MaintainerCard = make<MaintainerCardProps>("maintainer-card", "MaintainerCard");
/** Technologies grouped into frontend, backend and tooling. */
export const TechnologyStack = make<TechnologyStackProps>("tech-stack-grid", "TechnologyStack");

/** Registry-slug names, as used in generated code (`pascal(slug)`). */
export { TerminalIntroduction as TerminalIntro, TechnologyStack as TechStackGrid };
