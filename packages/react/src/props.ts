import type { CSSProperties } from "react";
import type { DeveloperProfile, ThemeDefinition } from "@devblocks/core";

/** Props every DevBlocks React component accepts. Generated property docs below mirror the registry manifests. */
export interface BlockBaseProps {
  /** Built-in theme id ("github-dark", "dracula", …) or a full ThemeDefinition. Default: "github-dark". */
  theme?: string | ThemeDefinition;
  /** Profile values that bound properties follow when the prop itself is not set. */
  profile?: Partial<DeveloperProfile>;
  /** Extra class on the root element (it always has `db-block db-<slug>`). */
  className?: string;
  /** Inline styles merged onto the root element. */
  style?: CSSProperties;
  id?: string;
  /** Accessible name for the block's landmark; defaults to the component summary. */
  "aria-label"?: string;
}

/** Props for <ProfileHero>. A focused introduction block with avatar, handle and tagline. */
export interface ProfileHeroProps extends BlockBaseProps {
  /** Display name Follows profile: Display name. */
  name?: string;
  /** Tagline Follows profile: Tagline. */
  tagline?: string;
  /** Username Follows profile: GitHub username. */
  username?: string;
  /** Bio Follows profile: Bio. */
  bio?: string;
  /** One URL per line. Follows profile: Links. */
  links?: string[];
  /** Leave empty to show initials. Follows profile: Avatar URL. */
  avatarUrl?: string;
  /** Background Default: "grid". */
  background?: "solid" | "grid" | "bar";
  /** Empty uses the theme accent. */
  accent?: string;
}

/** Props for <DeveloperStats>. A compact card of GitHub activity. Shows sample numbers until the live API is connected. */
export interface DeveloperStatsProps extends BlockBaseProps {
  /** Username Follows profile: GitHub username. */
  username?: string;
  /** Show stars Default: true. */
  showStars?: boolean;
  /** Show commits Default: true. */
  showCommits?: boolean;
  /** Show pull requests Default: true. */
  showPRs?: boolean;
  /** Show issues Default: false. */
  showIssues?: boolean;
  /** Show contributed to Default: true. */
  showContrib?: boolean;
  /** Layout Default: "list". */
  layout?: "list" | "grid";
  /** Card width Default: 440. */
  width?: number;
}

/** Props for <SkillMatrix>. Your technologies as a grid or pills, with optional icons. */
export interface SkillMatrixProps extends BlockBaseProps {
  /** One per line. Follows profile: Skills. */
  skills?: string[];
  /** Show icons Default: true. */
  showIcons?: boolean;
  /** Layout Default: "grid". */
  layout?: "grid" | "pills";
  /** Columns Default: 3. */
  columns?: number;
  /** Spacing Default: 8. */
  spacing?: number;
}

/** Props for <ProjectShowcase>. Highlight a repository with description, stack and stars. */
export interface ProjectShowcaseProps extends BlockBaseProps {
  /** Project title Follows profile: First project name. */
  title?: string;
  /** Description Follows profile: First project description. */
  description?: string;
  /** Repository URL Follows profile: First project URL. */
  repoUrl?: string;
  /** One per line. Follows profile: First project tags. */
  tags?: string[];
  /** Optional, e.g. “Active” or “Beta”. */
  status?: string;
  /** Typed by hand, not fetched. 0 hides it. Default: 0. */
  stars?: number;
  /** Layout Default: "card". */
  layout?: "card" | "compact";
}

/** Props for <ContributionTimeline>. Uses an imported GitHub calendar from `profile` when available; otherwise shows a labelled sample. */
export interface ContributionTimelineProps extends BlockBaseProps {
  /** Username Follows profile: GitHub username. */
  username?: string;
  /** Weeks shown Default: 30. */
  weeks?: number;
  /** Show time labels Default: true. */
  showLabels?: boolean;
  /** Show legend Default: true. */
  showLegend?: boolean;
}

/** Props for <TerminalIntroduction>. Introduce yourself as a terminal session with a blinking cursor. */
export interface TerminalIntroductionProps extends BlockBaseProps {
  /** Prompt user Follows profile: GitHub username. */
  user?: string;
  /** Prompt symbol Default: "$". */
  prompt?: string;
  /** Window title Default: "zsh — 80×24". */
  windowTitle?: string;
  /** Start a line with “$ ” to render it as a command. Follows profile: Name, tagline, skills and projects. */
  lines?: string[];
  /** Blinking cursor Default: true. */
  showCursor?: boolean;
}

/** Props for <MaintainerCard>. Show the open-source work you contribute to, with an optional sponsor link. */
export interface MaintainerCardProps extends BlockBaseProps {
  /** Name Follows profile: Display name. */
  name?: string;
  /** Optional year. */
  since?: string;
  /** One per line. Follows profile: Open-source contributions. */
  projects?: string[];
  /** Sponsors URL */
  sponsorsUrl?: string;
  /** Shown in the badge. Default: "Maintainer". */
  role?: string;
  /** Show badge Default: true. */
  showBadge?: boolean;
}

/** Props for <TechnologyStack>. Group your tools into frontend, backend and tooling. */
export interface TechnologyStackProps extends BlockBaseProps {
  /** One per line. Starts with your profile skills. Follows profile: Skills. */
  frontend?: string[];
  /** One per line. Default: []. */
  backend?: string[];
  /** One per line. Default: []. */
  tooling?: string[];
  /** Show headings Default: true. */
  showHeadings?: boolean;
}

