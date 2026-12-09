import type { ComponentCategory, ComponentConfiguration, ExportTarget } from "@devblocks/core";

export type ArtifactType = "component-preset" | "composition";

export type ArtifactTrustTier =
  | "built-in-renderer"
  | "validated-community-manifest"
  | "installed-community-artifact"
  | "deprecated-or-incompatible";

export type ArtifactStatus =
  "available" | "installed" | "update-available" | "deprecated" | "incompatible" | "unavailable";

export interface RegistryOwner {
  name: string;
  handle?: string | undefined;
  url?: string | undefined;
}

export interface ArtifactAuthor {
  name: string;
  handle?: string | undefined;
  url?: string | undefined;
}

export interface CompatibilitySpec {
  schemaVersion: string;
  minCoreVersion: string;
  maxCoreVersion?: string | undefined;
  rendererVersion: string;
  registryVersion: string;
}

export interface DeprecationNotice {
  deprecated: true;
  message: string;
  replacement?: string | undefined;
}

export interface RegistryMetadata {
  schemaVersion: string;
  id: string;
  name: string;
  description: string;
  owner: RegistryOwner;
  website?: string | undefined;
  repositoryUrl?: string | undefined;
  version: string;
  updatedAt: string;
  artifactCount: number;
  supportedDevBlocksVersions: {
    minCore: string;
    maxCore?: string | undefined;
    minRegistry?: string | undefined;
  };
}

export interface RegistryIndexEntry {
  id: string;
  slug: string;
  name: string;
  description: string;
  author: ArtifactAuthor;
  version: string;
  license: string;
  type: ArtifactType;
  category: ComponentCategory;
  keywords: string[];
  manifestPath: string;
  sha256: string;
  renderer?: string | undefined;
  renderers?: string[] | undefined;
  supportedThemes: string[] | "all";
  defaultTheme: string;
  supportedExportFormats: ExportTarget[];
  compatibility: CompatibilitySpec;
  deprecated?: DeprecationNotice | undefined;
  sample?: boolean | undefined;
}

export interface RegistryIndex extends RegistryMetadata {
  artifacts: RegistryIndexEntry[];
}

export interface ArtifactPreviewSpec {
  width: number;
  alt: string;
  thumbnailTheme?: string | undefined;
}

export interface ArtifactDocumentation {
  usage: string;
  notes: string[];
}

export interface ArtifactOrigin {
  registryId: string;
  registryName?: string | undefined;
  sourceUrl?: string | undefined;
  sample?: boolean | undefined;
}

export interface BaseCommunityManifest {
  schemaVersion: string;
  id: string;
  slug: string;
  name: string;
  description: string;
  author: ArtifactAuthor;
  version: string;
  license: string;
  category: ComponentCategory;
  keywords: string[];
  preview: ArtifactPreviewSpec;
  docs: ArtifactDocumentation;
  compatibility: CompatibilitySpec;
  supportedThemes: string[] | "all";
  defaultTheme: string;
  supportedExportFormats: ExportTarget[];
  dependencies: string[];
  origin: ArtifactOrigin;
  deprecated?: DeprecationNotice | undefined;
  sample?: boolean | undefined;
}

export interface ComponentPresetManifest extends BaseCommunityManifest {
  type: "component-preset";
  /** Trusted built-in renderer slug (e.g. "profile-hero"). */
  renderer: string;
  /** Optional preset theme alias (must match defaultTheme when provided). */
  theme?: string | undefined;
  /** Declarative property overrides validated against the trusted renderer schema. */
  props: ComponentConfiguration;
}

export interface CompositionItemSpec {
  /** Trusted built-in renderer slug. */
  renderer: string;
  /** Optional theme override for this block. */
  theme?: string | undefined;
  /** Optional descriptive section label. */
  label?: string | undefined;
  /** Declarative property overrides validated against this block's trusted renderer schema. */
  props: ComponentConfiguration;
}

export interface CompositionManifest extends BaseCommunityManifest {
  type: "composition";
  /** Ordered sequence of trusted built-in components. */
  components: CompositionItemSpec[];
  layout?:
    | {
        direction: "vertical";
        gap?: number | undefined;
      }
    | undefined;
}

export type CommunityArtifactManifest = ComponentPresetManifest | CompositionManifest;

export interface LockfileEntry {
  registrySource: string;
  registryId: string;
  artifactId: string;
  version: string;
  type: ArtifactType;
  sha256: string;
  installedAt: string;
  compatibility: CompatibilitySpec;
  localManifestPath: string;
  integrityNote: string;
}

export interface DevBlocksLockfile {
  lockfileVersion: 1;
  entries: LockfileEntry[];
}

export interface ConfiguredRegistrySource {
  name: string;
  url: string;
  addedAt: string;
  enabled: boolean;
}

export interface ValidationIssueDetail {
  severity: "error" | "warning";
  path: string;
  code: string;
  message: string;
}

export interface ManifestValidationResult {
  valid: boolean;
  manifest?: CommunityArtifactManifest | undefined;
  sha256?: string | undefined;
  issues: ValidationIssueDetail[];
}

export interface IndexValidationResult {
  valid: boolean;
  index?: RegistryIndex | undefined;
  issues: ValidationIssueDetail[];
}

export interface CompatibilityReport {
  compatible: boolean;
  unsupportedSchema: boolean;
  breakingChange: boolean;
  reasons: string[];
}
