import type { SvgComponentRenderer } from "../types/renderer.types.ts";
import { contributionTimelineSvg } from "./contribution-timeline.tsx";
import { developerStatsSvg } from "./developer-stats.tsx";
import { maintainerCardSvg } from "./maintainer-card.tsx";
import { profileHeroSvg } from "./profile-hero.tsx";
import { projectShowcaseSvg } from "./project-showcase.tsx";
import { skillMatrixSvg } from "./skill-matrix.tsx";
import { techStackGridSvg } from "./tech-stack-grid.tsx";
import { terminalIntroSvg } from "./terminal-intro.tsx";

/** Registry of trusted SVG renderers, keyed by RegistryComponent.meta.id. Only these produce SVG markup. */
export const svgRenderers: ReadonlyMap<string, SvgComponentRenderer> = new Map(
  [
    profileHeroSvg,
    developerStatsSvg,
    skillMatrixSvg,
    projectShowcaseSvg,
    contributionTimelineSvg,
    terminalIntroSvg,
    maintainerCardSvg,
    techStackGridSvg,
  ].map((r) => [r.componentId, r]),
);
