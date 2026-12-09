import type { CommunityArtifactManifest, RegistryIndexEntry } from "../types/index.ts";
import {
  SAMPLE_COMMUNITY_MANIFESTS,
  SAMPLE_REGISTRY_INDEX,
  serializeManifestCanonical,
} from "./examples.ts";
import { sha256Hex } from "../validation/index.ts";

export {
  SAMPLE_PRESETS,
  SAMPLE_COMPOSITIONS,
  SAMPLE_COMMUNITY_MANIFESTS,
  SAMPLE_REGISTRY_INDEX,
  manifestPathForSample,
  serializeManifestCanonical,
} from "./examples.ts";

/** Resolves a local sample artifact by id ("community.neon-profile"), "community:<id>", or slug ("neon-profile"). */
export function resolveSampleArtifact(idOrSlug: string): CommunityArtifactManifest | undefined {
  const clean = idOrSlug.trim().replace(/^community:/, "");
  return SAMPLE_COMMUNITY_MANIFESTS.find((m) => m.id === clean || m.slug === clean);
}

export function getSampleIndexEntry(artifactId: string): RegistryIndexEntry | undefined {
  return SAMPLE_REGISTRY_INDEX.artifacts.find((a) => a.id === artifactId || a.slug === artifactId);
}

export function getSampleManifestSha256(manifest: CommunityArtifactManifest): string {
  return sha256Hex(serializeManifestCanonical(manifest));
}
