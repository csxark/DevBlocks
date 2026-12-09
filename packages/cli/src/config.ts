import { z } from "zod";
import { profileSchema, type DeveloperProfile } from "@devblocks/core";

export const CONFIG_FILE = "devblocks.config.json";
export const PROFILE_FILE = "devblocks.profile.json";
export const CONFIG_VERSION = 1;
export const DEFAULT_THEME = "github-dark";
export const DEFAULT_OUTPUT = "./assets/devblocks";
export const MAX_COMPONENTS = 50;

const propValue = z.union([
  z.string().max(5000),
  z.number().finite(),
  z.boolean(),
  z.array(z.string().max(2000)).max(200),
]);

export const componentEntrySchema = z
  .object({
    /** Built-in component slug, e.g. "profile-hero". */
    id: z.string().min(1).max(100),
    enabled: z.boolean().default(true),
    /** Optional per-component theme override. */
    theme: z.string().max(100).optional(),
    /** Property overrides only; bound properties missing here follow the profile. */
    props: z.record(z.string().max(100), propValue).default({}),
  })
  .strict();

export const projectConfigSchema = z
  .object({
    $schema: z.string().optional(),
    version: z.literal(CONFIG_VERSION),
    theme: z.string().min(1).max(100),
    profile: z.string().min(1).max(500).default(`./${PROFILE_FILE}`),
    output: z
      .object({
        directory: z.string().min(1).max(500).default(DEFAULT_OUTPUT),
        readme: z.string().min(1).max(500).default("./README.md"),
        /** Heading written inside the managed README section; empty for none. */
        heading: z.string().max(200).default(""),
      })
      .strict()
      .default({ directory: DEFAULT_OUTPUT, readme: "./README.md", heading: "" }),
    components: z.array(componentEntrySchema).max(MAX_COMPONENTS).default([]),
  })
  .strict();

export type ComponentEntry = z.infer<typeof componentEntrySchema>;
export type DevBlocksProjectConfig = z.infer<typeof projectConfigSchema>;

export type Parsed<T> = { ok: true; value: T; migrated: boolean } | { ok: false; errors: string[] };

const formatIssues = (e: z.ZodError) =>
  e.issues.map((i) => `${i.path.length ? i.path.join(".") : "(root)"}: ${i.message}`);

/**
 * Migrations from older config versions, keyed by the version they upgrade from.
 * Version 1 is the first; add entries here when the format changes.
 */
const migrations: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {};

/** Parses a config object, running migrations. Unknown future versions are refused with a clear message. */
export function parseConfig(raw: unknown): Parsed<DevBlocksProjectConfig> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    return { ok: false, errors: [`${CONFIG_FILE} must contain a JSON object.`] };
  let obj = raw as Record<string, unknown>;
  const v = obj["version"];
  if (typeof v !== "number" || !Number.isInteger(v))
    return { ok: false, errors: [`version: expected the number ${CONFIG_VERSION}.`] };
  if (v > CONFIG_VERSION)
    return {
      ok: false,
      errors: [
        `version ${v} was written by a newer DevBlocks CLI; this one understands up to ${CONFIG_VERSION}. Update the CLI.`,
      ],
    };
  let migrated = false;
  for (let cur = v; cur < CONFIG_VERSION; cur++) {
    const m = migrations[cur];
    if (!m)
      return {
        ok: false,
        errors: [
          `version ${v} is no longer supported and has no migration. Run \`devblocks init --overwrite\` to recreate the file.`,
        ],
      };
    obj = m(obj);
    migrated = true;
  }
  const r = projectConfigSchema.safeParse(obj);
  return r.success
    ? { ok: true, value: r.data, migrated }
    : { ok: false, errors: formatIssues(r.error) };
}

export function parseConfigText(text: string): Parsed<DevBlocksProjectConfig> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return {
      ok: false,
      errors: [`${CONFIG_FILE} is not valid JSON: ${e instanceof Error ? e.message : String(e)}`],
    };
  }
  return parseConfig(raw);
}

export const serializeConfig = (c: DevBlocksProjectConfig) => JSON.stringify(c, null, 2) + "\n";

/** A blank profile. The CLI never pre-fills someone's identity, skills, projects or statistics. */
export const emptyProfile: DeveloperProfile = {
  displayName: "",
  username: "",
  githubUrl: "",
  avatarUrl: "",
  tagline: "",
  bio: "",
  links: [],
  skills: [],
  projects: [],
  experience: [],
  contributions: [],
};

/** Parses a profile file with the same schema the web app uses. Missing fields become empty, not sample data. */
export function parseProfileText(text: string): Parsed<DeveloperProfile> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return {
      ok: false,
      errors: [`Profile is not valid JSON: ${e instanceof Error ? e.message : String(e)}`],
    };
  }
  const r = profileSchema.safeParse(raw);
  if (!r.success) return { ok: false, errors: formatIssues(r.error) };
  return { ok: true, value: { ...emptyProfile, ...r.data } as DeveloperProfile, migrated: false };
}

export const serializeProfile = (p: DeveloperProfile) => JSON.stringify(p, null, 2) + "\n";

export function newConfig(
  theme: string,
  components: string[],
  heading = "",
): DevBlocksProjectConfig {
  return {
    version: CONFIG_VERSION,
    theme,
    profile: `./${PROFILE_FILE}`,
    output: { directory: DEFAULT_OUTPUT, readme: "./README.md", heading },
    components: components.map((id) => ({ id, enabled: true, props: {} })),
  };
}
