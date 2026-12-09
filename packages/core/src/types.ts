export type PropValue = string | number | boolean | string[];
export type ComponentConfiguration = Record<string, PropValue>;

export type PropertyType =
  "text" | "textarea" | "url" | "color" | "select" | "number" | "boolean" | "list";

export interface ComponentProperty {
  key: string;
  label: string;
  type: PropertyType;
  description?: string;
  options?: { label: string; value: string }[];
  min?: number;
  max?: number;
  step?: number;
  /** A required property must have a non-empty value for the component to validate. */
  required?: boolean;
  /** When set, the value follows the shared developer profile until the user overrides it. */
  bind?: ProfileBinding;
}

export interface ProfileBinding {
  /** Human label of the profile field, shown in the inspector ("Display name"). */
  label: string;
  /** Declarative profile field (see PROFILE_FIELDS in profile/fields.ts). Manifests never carry functions. */
  field: ProfileField;
}

/** Closed set of profile values a property can follow. */
export type ProfileField =
  | "displayName"
  | "username"
  | "tagline"
  | "bio"
  | "avatarUrl"
  | "githubUrl"
  | "blogUrl"
  | "skills"
  | "links.url"
  | "projects.0.name"
  | "projects.0.description"
  | "projects.0.url"
  | "projects.0.tags"
  | "contributions.summary"
  | "terminal.lines"
  | "githubStats.publicRepositories"
  | "githubStats.followers"
  | "githubStats.following"
  | "githubStats.publicGists"
  | "githubStats.status"
  | "githubStats.fetchedAt"
  | "projects.0.stars"
  | "projects.0.source"
  | "projects.0.starsAvailable"
  | "projects.0.forks"
  | "projects.0.updatedAt"
  | "projects.0.dataFreshness";

/**
 * Alt-text template. `{key}` inserts a value, `{key|fallback}` a fallback for empty values, `{key:count}` a
 * compact number; a `[...]` group is dropped when any value inside it is empty or zero.
 */
export interface ComponentSummary {
  title: string;
  subtitle?: string;
}

export type ComponentCategory =
  | "Profile"
  | "Statistics"
  | "Skills"
  | "Projects"
  | "Contributions"
  | "Animations"
  | "Developer Tools"
  | "Banners"
  | "Community";

export type ExportTarget = "github" | "svg" | "react";

export interface ComponentMetadata {
  /** Stable unique identifier (namespaced), e.g. "devblocks/profile-hero". */
  id: string;
  slug: string;
  name: string;
  description: string;
  category: ComponentCategory;
  tags: string[];
  /** Export targets this component supports. */
  targets: ExportTarget[];
  version: string;
  license: string;
  author: string;
  dependencies: string[];
  addedAt: string;
  popularity: number;
}

export interface ThemeTokens {
  background: string;
  surface: string;
  border: string;
  foreground: string;
  muted: string;
  accent: string;
  accentAlt: string;
}

export interface ThemeTypography {
  fontSans: string;
  fontMono: string;
  baseSize: number;
  headingWeight: number;
}
export interface ThemeSpacing {
  unit: number;
  cardPadding: number;
  gap: number;
}
export interface ThemeBorders {
  radius: number;
  width: number;
}
export interface ThemeShadows {
  card: string;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  description: string;
  dark: boolean;
  /** Color tokens. */
  tokens: ThemeTokens;
  typography: ThemeTypography;
  spacing: ThemeSpacing;
  borders: ThemeBorders;
  shadows: ThemeShadows;
}

export interface RenderProps {
  config: ComponentConfiguration;
  theme: ThemeDefinition;
  profile?: DeveloperProfile;
}

export interface PreviewMetadata {
  /** Natural width in px used by thumbnails, the SVG export and GitHub width attributes. */
  width: number;
  /** Short accessible description of what the preview shows. */
  alt: string;
}

export interface ComponentExample {
  title: string;
  props: ComponentConfiguration;
}

export interface ComponentDocs {
  usage: string;
  notes: string[];
}

/** How each export target is produced today. "satori" means the component has a registered Satori SVG renderer (@devblocks/renderer-svg). */
export interface RendererConfig {
  github: "static-image";
  svg: "satori";
  react: "component";
}

/** The standard DevBlocks component specification. Registry cards, detail pages, the playground and exporters all read this. */
export interface ComponentManifest {
  meta: ComponentMetadata;
  preview: PreviewMetadata;
  /** Property schema: drives inspector controls and validation. */
  properties: ComponentProperty[];
  /** Defaults for unbound properties. Bound properties resolve from the profile. */
  defaults: ComponentConfiguration;
  /** Theme ids this component supports, or "all". */
  themes: string[] | "all";
  examples: ComponentExample[];
  docs: ComponentDocs;
  renderer: RendererConfig;
  /** Declarative alt text / accessible summary used by every export target. */
  summary: ComponentSummary;
}

/** Older name of ComponentManifest. */
export type RegistryComponent = ComponentManifest;

export interface ProfileLink {
  label: string;
  url: string;
}
export interface ProfileProject {
  name: string;
  description: string;
  url: string;
  tags: string[];
  stars?: number;
  forks?: number;
  language?: string;
  updatedAt?: string;
  source?: "manual" | "github";
  fetchedAt?: string;
  dataFreshness?: "fresh" | "stale";
}
export interface ProfileExperience {
  role: string;
  organization: string;
  period: string;
}
export interface ProfileContribution {
  project: string;
  description: string;
  url: string;
}
export interface GithubProfileStats {
  source: "github";
  fetchedAt: string;
  status: "fresh" | "stale";
  publicRepositories?: number;
  followers?: number;
  following?: number;
  publicGists?: number;
}
export interface ContributionCalendarSnapshot {
  source: "github";
  username: string;
  from: string;
  to: string;
  fetchedAt: string;
  status: "fresh" | "stale";
  totalContributions: number;
  totalCommits: number;
  totalIssueContributions: number;
  totalPullRequestContributions: number;
  weeks: {
    firstDay: string;
    days: { date: string; count: number; level: 0 | 1 | 2 | 3 | 4; weekday: number }[];
  }[];
}

export type SynchronizedProfileField =
  "displayName" | "bio" | "githubUrl" | "blogUrl" | "avatarUrl";
export type ProfileDataSource =
  "manual" | "github" | "local-snapshot" | "sample" | "community" | "default";
export interface ProfileValueProvenance {
  source: ProfileDataSource;
  fetchedAt?: string;
  status?: "fresh" | "stale" | "missing" | "error" | "sample";
}

export interface DeveloperProfile {
  displayName: string;
  username: string;
  githubUrl: string;
  blogUrl?: string;
  avatarUrl: string;
  tagline: string;
  bio: string;
  links: ProfileLink[];
  skills: string[];
  projects: ProfileProject[];
  experience: ProfileExperience[];
  contributions: ProfileContribution[];
  githubStats?: GithubProfileStats;
  githubContributionCalendar?: ContributionCalendarSnapshot;
  githubFieldSources?: Partial<Record<SynchronizedProfileField, ProfileValueProvenance>>;
}

/** Provenance metadata when a playground block comes from an installed community preset or composition. */
export interface PlaygroundBlockOrigin {
  artifactId: string;
  version: string;
  registryId: string;
  kind: "component-preset" | "composition";
  /** Initial declarative preset props kept separate from user overrides. */
  presetProps?: ComponentConfiguration | undefined;
}

/** One placed block in a composition (in-memory and localStorage shape). */
export interface PlaygroundBlock {
  id: string;
  slug: string;
  themeId: string;
  /** Overrides only: bound properties missing here follow the profile. */
  config: ComponentConfiguration;
  /** Optional community origin metadata (purely declarative). */
  origin?: PlaygroundBlockOrigin | undefined;
}

/** Portable, serialisable component instance used in JSON exports. */
export interface ComponentInstance {
  componentId: string;
  instanceId: string;
  props: ComponentConfiguration;
  theme: string;
  order: number;
}
