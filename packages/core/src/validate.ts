import type {
  ComponentConfiguration,
  ComponentProperty,
  PropValue,
  RegistryComponent,
  ThemeDefinition,
} from "./types.ts";
import { summarize } from "./summary.ts";
import { isProfileField } from "./profile/fields.ts";

/** Pure validation rules shared by the playground, the CLI and the renderers. No React, no DOM. */
export type Severity = "error" | "warning";
export interface ValidationIssue {
  severity: Severity;
  field?: string;
  message: string;
}

const TARGETS = ["github", "svg", "react"] as const;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SEMVER = /^\d+\.\d+\.\d+$/;

export function isValidUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function typeMatches(prop: ComponentProperty, v: PropValue): boolean {
  switch (prop.type) {
    case "number":
      return typeof v === "number" && Number.isFinite(v);
    case "boolean":
      return typeof v === "boolean";
    case "list":
      return Array.isArray(v) && v.every((x) => typeof x === "string");
    default:
      return typeof v === "string";
  }
}

const isEmpty = (v: PropValue | undefined) =>
  v === undefined ||
  (typeof v === "string" && v.trim() === "") ||
  (Array.isArray(v) && v.every((x) => x.trim() === ""));

/** Checks one property value against its schema. Returns null when valid. */
export function validateValue(
  prop: ComponentProperty,
  v: PropValue | undefined,
): ValidationIssue | null {
  if (isEmpty(v))
    return prop.required
      ? { severity: "error", field: prop.key, message: `${prop.label} is required.` }
      : null;
  if (v === undefined) return null;
  if (!typeMatches(prop, v))
    return {
      severity: "error",
      field: prop.key,
      message: `${prop.label} must be a ${prop.type === "list" ? "list of text" : prop.type}.`,
    };
  if (prop.type === "url" && typeof v === "string" && !isValidUrl(v))
    return {
      severity: "error",
      field: prop.key,
      message: `${prop.label} must be a full http(s) URL.`,
    };
  if (prop.type === "color" && typeof v === "string" && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v))
    return {
      severity: "error",
      field: prop.key,
      message: `${prop.label} must be a hex color such as #fe7f2d.`,
    };
  if (
    prop.type === "select" &&
    typeof v === "string" &&
    prop.options &&
    !prop.options.some((o) => o.value === v)
  )
    return {
      severity: "error",
      field: prop.key,
      message: `${prop.label} has an unknown option “${v}”.`,
    };
  if (prop.type === "number" && typeof v === "number") {
    if (prop.min !== undefined && v < prop.min)
      return {
        severity: "warning",
        field: prop.key,
        message: `${prop.label} is below ${prop.min}.`,
      };
    if (prop.max !== undefined && v > prop.max)
      return {
        severity: "warning",
        field: prop.key,
        message: `${prop.label} is above ${prop.max}.`,
      };
  }
  return null;
}

/** Validates a resolved configuration (defaults + profile + overrides) against the component schema. */
export function validateConfig(
  component: RegistryComponent,
  config: ComponentConfiguration,
): ValidationIssue[] {
  const issues = component.properties
    .map((p) => validateValue(p, config[p.key]))
    .filter((i): i is ValidationIssue => i !== null);
  if (!summarize(component, config).title.trim())
    issues.push({
      severity: "warning",
      message: "The exported image has no text for its alt description.",
    });
  return issues;
}

/** Validates a component definition: metadata, schema, defaults, themes and export targets. */
export function validateComponent(
  component: RegistryComponent,
  themes: ThemeDefinition[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { meta } = component;
  const err = (message: string, field?: string) =>
    issues.push({ severity: "error", message, ...(field ? { field } : {}) });
  if (!SLUG.test(meta.slug)) err(`Slug “${meta.slug}” must be lowercase words joined by hyphens.`);
  if (!meta.id.endsWith(`/${meta.slug}`)) err(`Id “${meta.id}” must end with “/${meta.slug}”.`);
  if (!meta.name.trim()) err("Name is missing.");
  if (!meta.description.trim()) err("Description is missing.");
  if (!SEMVER.test(meta.version)) err(`Version “${meta.version}” is not semver (x.y.z).`);
  if (!meta.license.trim()) err("License is missing.");
  if (!meta.author.trim()) err("Author is missing.");
  if (meta.targets.length === 0) err("At least one export target is required.");
  for (const t of meta.targets)
    if (!(TARGETS as readonly string[]).includes(t)) err(`Unknown export target “${t}”.`);
  if (!component.preview.alt.trim()) err("Preview alt text is missing.");
  if (!component.summary?.title?.trim()) err("Summary title template is missing.");
  if (component.preview.width <= 0) err("Preview width must be positive.");
  const keys = new Set<string>();
  for (const p of component.properties) {
    if (keys.has(p.key)) err(`Duplicate property “${p.key}”.`, p.key);
    keys.add(p.key);
    if (p.type === "select" && !p.options?.length)
      err(`Select property “${p.key}” has no options.`, p.key);
    if (p.bind && !isProfileField(p.bind.field))
      err(`Property “${p.key}” binds to unknown profile field “${String(p.bind.field)}”.`, p.key);
    if (!p.bind && component.defaults[p.key] === undefined)
      err(`Property “${p.key}” has no default and no profile binding.`, p.key);
    const d = component.defaults[p.key];
    if (d !== undefined && !typeMatches(p, d))
      err(`Default for “${p.key}” does not match type ${p.type}.`, p.key);
  }
  for (const k of Object.keys(component.defaults))
    if (!keys.has(k)) err(`Default “${k}” is not in the property schema.`, k);
  if (component.themes !== "all")
    for (const id of component.themes)
      if (!themes.some((t) => t.id === id)) err(`Theme “${id}” does not exist.`);
  for (const ex of component.examples)
    for (const k of Object.keys(ex.props))
      if (!keys.has(k)) err(`Example “${ex.title}” sets unknown property “${k}”.`, k);
  return issues;
}
