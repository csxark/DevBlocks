import { z } from "zod";

export const SUPPORTED_MANIFEST_SCHEMA_VERSION = "1.0.0";
export const MAX_MANIFEST_BYTES = 64 * 1024;
export const MAX_REGISTRY_INDEX_BYTES = 512 * 1024;

export const SEMVER_REGEX = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
export const SLUG_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const ARTIFACT_ID_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*\.[a-z0-9]+(-[a-z0-9]+)*$/;
export const SHA256_REGEX = /^[a-f0-9]{64}$/;
export const LICENSE_REGEX = /^[A-Za-z0-9][A-Za-z0-9.+-]{0,63}$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

export const CATEGORY_VALUES = [
  "Profile",
  "Statistics",
  "Skills",
  "Projects",
  "Contributions",
  "Animations",
  "Developer Tools",
  "Banners",
  "Community",
] as const;

export const EXPORT_TARGET_VALUES = ["github", "svg", "react"] as const;

export const propValueSchema = z.union([
  z.string().max(2000),
  z.number().finite(),
  z.boolean(),
  z.array(z.string().max(1000)).max(100),
]);

export const propsRecordSchema = z.record(z.string().min(1).max(80), propValueSchema);

export const personSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    handle: z.string().trim().min(1).max(60).optional(),
    url: z.string().trim().min(1).max(300).optional(),
  })
  .strict();

export const compatibilitySpecSchema = z
  .object({
    schemaVersion: z.string().regex(SEMVER_REGEX, "schemaVersion must be semver x.y.z"),
    minCoreVersion: z.string().regex(SEMVER_REGEX, "minCoreVersion must be semver x.y.z"),
    maxCoreVersion: z
      .string()
      .regex(SEMVER_REGEX, "maxCoreVersion must be semver x.y.z")
      .optional(),
    rendererVersion: z.string().regex(SEMVER_REGEX, "rendererVersion must be semver x.y.z"),
    registryVersion: z.string().regex(SEMVER_REGEX, "registryVersion must be semver x.y.z"),
  })
  .strict();

export const deprecationSchema = z
  .object({
    deprecated: z.literal(true),
    message: z.string().trim().min(1).max(300),
    replacement: z.string().regex(ARTIFACT_ID_REGEX).optional(),
  })
  .strict();

export const previewSpecSchema = z
  .object({
    width: z.number().int().min(200).max(1200),
    alt: z.string().trim().min(1).max(240),
    thumbnailTheme: z.string().regex(SLUG_REGEX).optional(),
  })
  .strict();

export const docsSpecSchema = z
  .object({
    usage: z.string().trim().min(1).max(1000),
    notes: z.array(z.string().trim().min(1).max(300)).max(10).default([]),
  })
  .strict();

export const originSpecSchema = z
  .object({
    registryId: z.string().regex(SLUG_REGEX, "origin.registryId must be a valid slug"),
    registryName: z.string().trim().min(1).max(120).optional(),
    sourceUrl: z.string().trim().min(1).max(400).optional(),
    sample: z.boolean().optional(),
  })
  .strict();

export const relativeManifestPathSchema = z
  .string()
  .min(6)
  .max(240)
  .regex(/^[a-zA-Z0-9._/-]+\.json$/, "manifestPath must be a relative .json path")
  .refine(
    (p) => !p.startsWith("/") && !p.includes("..") && !p.includes("\\") && !p.includes("//"),
    "manifestPath must stay inside the registry root without '..' or leading '/'",
  );

const baseManifestFields = {
  schemaVersion: z.string().regex(SEMVER_REGEX, "schemaVersion must be semver x.y.z"),
  id: z.string().regex(ARTIFACT_ID_REGEX, "id must follow <namespace>.<slug> lowercase format"),
  slug: z.string().regex(SLUG_REGEX, "slug must be lowercase words joined by hyphens"),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(500),
  author: personSchema,
  version: z.string().regex(SEMVER_REGEX, "version must be semver x.y.z"),
  license: z
    .string()
    .regex(LICENSE_REGEX, "license must be a valid SPDX-style identifier (e.g. MIT)"),
  category: z.enum(CATEGORY_VALUES),
  keywords: z.array(z.string().trim().min(1).max(40)).min(1).max(12),
  preview: previewSpecSchema,
  docs: docsSpecSchema,
  compatibility: compatibilitySpecSchema,
  supportedThemes: z.union([
    z.literal("all"),
    z.array(z.string().regex(SLUG_REGEX)).min(1).max(20),
  ]),
  defaultTheme: z.string().regex(SLUG_REGEX),
  supportedExportFormats: z.array(z.enum(EXPORT_TARGET_VALUES)).min(1).max(3),
  dependencies: z.array(z.string().trim().min(1).max(100)).max(16).default([]),
  origin: originSpecSchema,
  deprecated: deprecationSchema.optional(),
  sample: z.boolean().optional(),
};

export const componentPresetManifestSchema = z
  .object({
    ...baseManifestFields,
    type: z.literal("component-preset"),
    renderer: z.string().min(1).max(100),
    theme: z.string().regex(SLUG_REGEX).optional(),
    props: propsRecordSchema.default({}),
  })
  .strict();

export const compositionItemSchema = z
  .object({
    renderer: z.string().min(1).max(100),
    theme: z.string().regex(SLUG_REGEX).optional(),
    label: z.string().trim().min(1).max(80).optional(),
    props: propsRecordSchema.default({}),
  })
  .strict();

export const compositionManifestSchema = z
  .object({
    ...baseManifestFields,
    type: z.literal("composition"),
    components: z.array(compositionItemSchema).min(1).max(12),
    layout: z
      .object({
        direction: z.literal("vertical"),
        gap: z.number().int().min(0).max(64).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const communityManifestSchema = z.discriminatedUnion("type", [
  componentPresetManifestSchema,
  compositionManifestSchema,
]);

export const registryIndexEntrySchema = z
  .object({
    id: z.string().regex(ARTIFACT_ID_REGEX),
    slug: z.string().regex(SLUG_REGEX),
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().min(1).max(500),
    author: personSchema,
    version: z.string().regex(SEMVER_REGEX),
    license: z.string().regex(LICENSE_REGEX),
    type: z.enum(["component-preset", "composition"]),
    category: z.enum(CATEGORY_VALUES),
    keywords: z.array(z.string().trim().min(1).max(40)).min(1).max(12),
    manifestPath: relativeManifestPathSchema,
    sha256: z.string().regex(SHA256_REGEX, "sha256 must be 64 lowercase hex characters"),
    renderer: z.string().min(1).max(100).optional(),
    renderers: z.array(z.string().min(1).max(100)).min(1).max(12).optional(),
    supportedThemes: z.union([
      z.literal("all"),
      z.array(z.string().regex(SLUG_REGEX)).min(1).max(20),
    ]),
    defaultTheme: z.string().regex(SLUG_REGEX),
    supportedExportFormats: z.array(z.enum(EXPORT_TARGET_VALUES)).min(1).max(3),
    compatibility: compatibilitySpecSchema,
    deprecated: deprecationSchema.optional(),
    sample: z.boolean().optional(),
  })
  .strict();

export const registryIndexSchema = z
  .object({
    schemaVersion: z.string().regex(SEMVER_REGEX),
    id: z.string().regex(SLUG_REGEX),
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().min(1).max(500),
    owner: personSchema,
    website: z.string().trim().min(1).max(300).optional(),
    repositoryUrl: z.string().trim().min(1).max(300).optional(),
    version: z.string().regex(SEMVER_REGEX),
    updatedAt: z.string().regex(ISO_DATE_REGEX, "updatedAt must be ISO-8601 UTC timestamp"),
    artifactCount: z.number().int().min(0).max(5000),
    supportedDevBlocksVersions: z
      .object({
        minCore: z.string().regex(SEMVER_REGEX),
        maxCore: z.string().regex(SEMVER_REGEX).optional(),
        minRegistry: z.string().regex(SEMVER_REGEX).optional(),
      })
      .strict(),
    artifacts: z.array(registryIndexEntrySchema).max(5000),
  })
  .strict();

export const lockfileEntrySchema = z
  .object({
    registrySource: z.string().min(1).max(400),
    registryId: z.string().regex(SLUG_REGEX),
    artifactId: z.string().regex(ARTIFACT_ID_REGEX),
    version: z.string().regex(SEMVER_REGEX),
    type: z.enum(["component-preset", "composition"]),
    sha256: z.string().regex(SHA256_REGEX),
    installedAt: z.string().regex(ISO_DATE_REGEX),
    compatibility: compatibilitySpecSchema,
    localManifestPath: z.string().min(1).max(300),
    integrityNote: z.string().min(1).max(300),
  })
  .strict();

export const lockfileSchema = z
  .object({
    lockfileVersion: z.literal(1),
    entries: z.array(lockfileEntrySchema).max(200),
  })
  .strict();

export const configuredRegistrySourceSchema = z
  .object({
    name: z.string().regex(SLUG_REGEX),
    url: z.string().min(1).max(400),
    addedAt: z.string().regex(ISO_DATE_REGEX),
    enabled: z.boolean().default(true),
  })
  .strict();

export const configuredRegistriesFileSchema = z
  .object({
    version: z.literal(1),
    registries: z.array(configuredRegistrySourceSchema).max(50),
  })
  .strict();
