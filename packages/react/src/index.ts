/**
 * @devblocks/react — the eight DevBlocks components as real React components.
 * React is a peer dependency. Styling is inline + CSS variables; `@devblocks/react/styles.css` is optional.
 */
export {
  ProfileHero,
  DeveloperStats,
  SkillMatrix,
  ProjectShowcase,
  ContributionTimeline,
  TerminalIntroduction,
  MaintainerCard,
  TechnologyStack,
  TerminalIntro,
  TechStackGrid,
} from "./components.tsx";
export {
  DevBlock,
  blockViews,
  resolveTheme,
  propsToConfig,
  type DevBlockProps,
} from "./blocks.tsx";
export { Frame, Chip, themeVars, FONT_SANS, FONT_MONO } from "./frame.tsx";
export type * from "./props.ts";
export { themes, getTheme, type ThemeDefinition, type DeveloperProfile } from "@devblocks/core";
