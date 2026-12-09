/**
 * @devblocks/core — platform-independent types, themes, profile schema, validation and export helpers.
 * No browser or Node globals, no React. Every other DevBlocks package builds on this one.
 */
export type * from "./types.ts";
export { str, num, bool, list, hash, formatCount } from "./config.ts";
export { themes, getTheme, defaultThemeId } from "./themes.ts";
export { emptyProfile } from "./profile/empty.ts";
export {
  contributionCalendarSnapshotSchema,
  profileSchema,
  parseProfile,
  parseProfileJson,
  serializeProfile,
  type ParseResult,
} from "./profile/schema.ts";
export { resolveConfig, isOverridden } from "./profile/resolve.ts";
export { PROFILE_FIELDS, isProfileField, readProfileField } from "./profile/fields.ts";
export {
  validateValue,
  validateConfig,
  validateComponent,
  isValidUrl,
  type ValidationIssue,
  type Severity,
} from "./validate.ts";
export { summarize, expandTemplate } from "./summary.ts";
export { renderMarkdown, altText, svgFilename } from "./exports/markdown.ts";
export { renderReact, propToJsx, pascal } from "./exports/react-code.ts";
export { assetFileNames } from "./exports/asset-names.ts";
export { DevBlocksError } from "./errors.ts";
export { CORE_VERSION, REGISTRY_SCHEMA_VERSION } from "./version.ts";
export const EXPORT_TARGETS = ["github", "svg", "react"] as const;
