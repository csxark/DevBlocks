import { CORE_VERSION } from "@devblocks/core";
import { REGISTRY_PACKAGE_VERSION, RENDERER_COMPAT_VERSION } from "../compatibility/index.ts";
import { SUPPORTED_MANIFEST_SCHEMA_VERSION } from "../schemas/index.ts";
import type {
  CommunityArtifactManifest,
  ComponentPresetManifest,
  CompositionManifest,
  RegistryIndex,
  RegistryIndexEntry,
} from "../types/index.ts";
import { sha256Hex } from "../validation/index.ts";

const COMPAT = {
  schemaVersion: SUPPORTED_MANIFEST_SCHEMA_VERSION,
  minCoreVersion: CORE_VERSION,
  rendererVersion: RENDERER_COMPAT_VERSION,
  registryVersion: REGISTRY_PACKAGE_VERSION,
} as const;

const ORIGIN = {
  registryId: "devblocks-examples",
  registryName: "DevBlocks Sample Registry (Local Examples)",
  sample: true,
} as const;

export const SAMPLE_PRESETS: ComponentPresetManifest[] = [
  {
    schemaVersion: SUPPORTED_MANIFEST_SCHEMA_VERSION,
    id: "community.neon-profile",
    slug: "neon-profile",
    name: "Neon Profile Hero",
    description:
      "High-contrast cyberpunk profile hero preset with cyan accent bar and focused tagline.",
    author: { name: "DevBlocks Samples", handle: "devblocks-examples" },
    version: "1.0.0",
    license: "MIT",
    type: "component-preset",
    category: "Profile",
    keywords: ["neon", "cyberpunk", "hero", "profile", "bar"],
    preview: {
      width: 520,
      alt: "Cyberpunk neon profile hero card with cyan accent bar",
      thumbnailTheme: "cyberpunk",
    },
    docs: {
      usage:
        "Local example preset for profile-hero. Override tagline or bind fields from your profile.",
      notes: [
        "Uses the trusted built-in profile-hero renderer.",
        "Local example manifest only — not a published community package.",
      ],
    },
    compatibility: { ...COMPAT },
    supportedThemes: ["cyberpunk", "tokyo-night", "dracula", "github-dark"],
    defaultTheme: "cyberpunk",
    theme: "cyberpunk",
    supportedExportFormats: ["github", "svg", "react"],
    dependencies: ["profile-hero"],
    origin: { ...ORIGIN },
    sample: true,
    renderer: "profile-hero",
    props: {
      background: "bar",
      accent: "#00f0ff",
      tagline: "Building resilient developer tooling & neon UIs",
    },
  },
  {
    schemaVersion: SUPPORTED_MANIFEST_SCHEMA_VERSION,
    id: "community.minimal-stats",
    slug: "minimal-stats",
    name: "Minimal Grid Stats",
    description:
      "Compact Nord-themed 2-column statistics grid focused on stars, commits, and pull requests.",
    author: { name: "DevBlocks Samples", handle: "devblocks-examples" },
    version: "1.0.0",
    license: "MIT",
    type: "component-preset",
    category: "Statistics",
    keywords: ["stats", "grid", "minimal", "nord", "metrics"],
    preview: {
      width: 420,
      alt: "Compact grid of developer GitHub statistics",
      thumbnailTheme: "nord",
    },
    docs: {
      usage: "Local example preset for developer-stats in compact grid mode.",
      notes: [
        "Uses the trusted built-in developer-stats renderer.",
        "Local example manifest only — not a published community package.",
      ],
    },
    compatibility: { ...COMPAT },
    supportedThemes: "all",
    defaultTheme: "nord",
    theme: "nord",
    supportedExportFormats: ["github", "svg", "react"],
    dependencies: ["developer-stats"],
    origin: { ...ORIGIN },
    sample: true,
    renderer: "developer-stats",
    props: {
      layout: "grid",
      width: 420,
      showStars: true,
      showCommits: true,
      showPRs: true,
      showIssues: false,
      showContrib: false,
    },
  },
  {
    schemaVersion: SUPPORTED_MANIFEST_SCHEMA_VERSION,
    id: "community.compact-oss-card",
    slug: "compact-oss-card",
    name: "Compact OSS Card",
    description:
      "Streamlined Tokyo Night project showcase card tailored for active open-source repositories.",
    author: { name: "DevBlocks Samples", handle: "devblocks-examples" },
    version: "1.0.0",
    license: "Apache-2.0",
    type: "component-preset",
    category: "Projects",
    keywords: ["project", "oss", "compact", "tokyo-night", "repo"],
    preview: {
      width: 480,
      alt: "Compact open-source project showcase card",
      thumbnailTheme: "tokyo-night",
    },
    docs: {
      usage: "Local example preset for project-showcase in compact layout.",
      notes: [
        "Uses the trusted built-in project-showcase renderer.",
        "Local example manifest only — not a published community package.",
      ],
    },
    compatibility: { ...COMPAT },
    supportedThemes: "all",
    defaultTheme: "tokyo-night",
    theme: "tokyo-night",
    supportedExportFormats: ["github", "svg", "react"],
    dependencies: ["project-showcase"],
    origin: { ...ORIGIN },
    sample: true,
    renderer: "project-showcase",
    props: {
      layout: "compact",
      status: "Active",
    },
  },
  {
    schemaVersion: SUPPORTED_MANIFEST_SCHEMA_VERSION,
    id: "community.retro-terminal-bio",
    slug: "retro-terminal-bio",
    name: "Retro Terminal Bio",
    description:
      "Dracula-styled terminal introduction card with fish shell prompt and cursor indicator.",
    author: { name: "DevBlocks Samples", handle: "devblocks-examples" },
    version: "1.0.0",
    license: "MIT",
    type: "component-preset",
    category: "Animations",
    keywords: ["terminal", "retro", "dracula", "shell", "bio"],
    preview: { width: 520, alt: "Dracula terminal introduction card", thumbnailTheme: "dracula" },
    docs: {
      usage: "Local example preset for terminal-intro with custom prompt symbol and title.",
      notes: [
        "Uses the trusted built-in terminal-intro renderer.",
        "Local example manifest only — not a published community package.",
      ],
    },
    compatibility: { ...COMPAT },
    supportedThemes: "all",
    defaultTheme: "dracula",
    theme: "dracula",
    supportedExportFormats: ["github", "svg", "react"],
    dependencies: ["terminal-intro"],
    origin: { ...ORIGIN },
    sample: true,
    renderer: "terminal-intro",
    props: {
      prompt: ">",
      windowTitle: "fish — 90x24",
      showCursor: true,
    },
  },
];

export const SAMPLE_COMPOSITIONS: CompositionManifest[] = [
  {
    schemaVersion: SUPPORTED_MANIFEST_SCHEMA_VERSION,
    id: "community.developer-portfolio",
    slug: "developer-portfolio",
    name: "Full-Stack Developer Portfolio",
    description:
      "Three-block declarative portfolio combining profile hero, pill skill matrix, and project showcase.",
    author: { name: "DevBlocks Samples", handle: "devblocks-examples" },
    version: "1.0.0",
    license: "MIT",
    type: "composition",
    category: "Profile",
    keywords: ["portfolio", "composition", "full-stack", "profile", "skills"],
    preview: {
      width: 520,
      alt: "Multi-block developer portfolio composition",
      thumbnailTheme: "tokyo-night",
    },
    docs: {
      usage:
        "Expands into profile-hero, skill-matrix, and project-showcase blocks in your playground or CLI build.",
      notes: [
        "All three blocks render through trusted built-in DevBlocks renderers.",
        "Local example manifest only — not a published community package.",
      ],
    },
    compatibility: { ...COMPAT },
    supportedThemes: "all",
    defaultTheme: "tokyo-night",
    supportedExportFormats: ["github", "svg", "react"],
    dependencies: ["profile-hero", "skill-matrix", "project-showcase"],
    origin: { ...ORIGIN },
    sample: true,
    components: [
      {
        renderer: "profile-hero",
        label: "Header",
        props: { background: "grid" },
      },
      {
        renderer: "skill-matrix",
        label: "Core Skills",
        props: { layout: "pills", showIcons: true, spacing: 8 },
      },
      {
        renderer: "project-showcase",
        label: "Featured Project",
        props: { layout: "card", status: "Featured" },
      },
    ],
    layout: { direction: "vertical", gap: 16 },
  },
  {
    schemaVersion: SUPPORTED_MANIFEST_SCHEMA_VERSION,
    id: "community.open-source-maintainer",
    slug: "open-source-maintainer",
    name: "Open-Source Maintainer Bundle",
    description: "Profile hero paired with maintainer card and 52-week contribution heatmap.",
    author: { name: "DevBlocks Samples", handle: "devblocks-examples" },
    version: "1.0.0",
    license: "MIT",
    type: "composition",
    category: "Community",
    keywords: ["maintainer", "open-source", "contributions", "bundle", "composition"],
    preview: {
      width: 520,
      alt: "Open-source maintainer composition with heatmap",
      thumbnailTheme: "catppuccin-mocha",
    },
    docs: {
      usage: "Expands into profile-hero, maintainer-card, and contribution-timeline.",
      notes: [
        "All blocks render through trusted built-in DevBlocks renderers.",
        "Local example manifest only — not a published community package.",
      ],
    },
    compatibility: { ...COMPAT },
    supportedThemes: "all",
    defaultTheme: "catppuccin-mocha",
    supportedExportFormats: ["github", "svg", "react"],
    dependencies: ["profile-hero", "maintainer-card", "contribution-timeline"],
    origin: { ...ORIGIN },
    sample: true,
    components: [
      {
        renderer: "profile-hero",
        label: "Identity",
        props: { background: "bar" },
      },
      {
        renderer: "maintainer-card",
        label: "Maintainer Role",
        props: { role: "Core Maintainer", showBadge: true },
      },
      {
        renderer: "contribution-timeline",
        label: "Annual Activity",
        props: { weeks: 52, showLabels: true, showLegend: true },
      },
    ],
    layout: { direction: "vertical", gap: 16 },
  },
];

export const SAMPLE_COMMUNITY_MANIFESTS: CommunityArtifactManifest[] = [
  ...SAMPLE_PRESETS,
  ...SAMPLE_COMPOSITIONS,
];

export function manifestPathForSample(manifest: CommunityArtifactManifest): string {
  return manifest.type === "component-preset"
    ? `components/profile-presets/${manifest.slug}/manifest.json`
    : `components/compositions/${manifest.slug}/manifest.json`;
}

export function serializeManifestCanonical(manifest: CommunityArtifactManifest): string {
  return JSON.stringify(manifest, null, 2) + "\n";
}

function toIndexEntry(manifest: CommunityArtifactManifest): RegistryIndexEntry {
  const manifestPath = manifestPathForSample(manifest);
  const sha256 = sha256Hex(serializeManifestCanonical(manifest));
  return {
    id: manifest.id,
    slug: manifest.slug,
    name: manifest.name,
    description: manifest.description,
    author: manifest.author,
    version: manifest.version,
    license: manifest.license,
    type: manifest.type,
    category: manifest.category,
    keywords: manifest.keywords,
    manifestPath,
    sha256,
    ...(manifest.type === "component-preset"
      ? { renderer: manifest.renderer }
      : { renderers: [...new Set(manifest.components.map((c) => c.renderer))] }),
    supportedThemes: manifest.supportedThemes,
    defaultTheme: manifest.defaultTheme,
    supportedExportFormats: manifest.supportedExportFormats,
    compatibility: manifest.compatibility,
    ...(manifest.deprecated ? { deprecated: manifest.deprecated } : {}),
    sample: true,
  };
}

export const SAMPLE_REGISTRY_INDEX: RegistryIndex = {
  schemaVersion: SUPPORTED_MANIFEST_SCHEMA_VERSION,
  id: "devblocks-examples",
  name: "DevBlocks Sample Registry (Local Examples)",
  description:
    "Locally bundled example presets and compositions for offline development and evaluation. Not an official remote marketplace.",
  owner: { name: "DevBlocks Local Examples" },
  version: "0.1.0",
  updatedAt: "2026-12-01T00:00:00Z",
  artifactCount: SAMPLE_COMMUNITY_MANIFESTS.length,
  supportedDevBlocksVersions: {
    minCore: CORE_VERSION,
    minRegistry: REGISTRY_PACKAGE_VERSION,
  },
  artifacts: SAMPLE_COMMUNITY_MANIFESTS.map(toIndexEntry),
};
