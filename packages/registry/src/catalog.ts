import type { ComponentCategory, ComponentManifest } from "@devblocks/core";
import { profileHero } from "./manifests/profile-hero.ts";
import { developerStats } from "./manifests/developer-stats.ts";
import { skillMatrix } from "./manifests/skill-matrix.ts";
import { projectShowcase } from "./manifests/project-showcase.ts";
import { contributionTimeline } from "./manifests/contribution-timeline.ts";
import { terminalIntro } from "./manifests/terminal-intro.ts";
import { maintainerCard } from "./manifests/maintainer-card.ts";
import { techStackGrid } from "./manifests/tech-stack-grid.ts";

export const registry: ComponentManifest[] = [
  profileHero,
  developerStats,
  skillMatrix,
  projectShowcase,
  contributionTimeline,
  terminalIntro,
  maintainerCard,
  techStackGrid,
];

export const categories: ComponentCategory[] = [
  "Profile",
  "Statistics",
  "Skills",
  "Projects",
  "Contributions",
  "Animations",
  "Developer Tools",
  "Banners",
  "Community",
];

export function getComponent(slug: string): ComponentManifest | undefined {
  return registry.find((c) => c.meta.slug === slug);
}
