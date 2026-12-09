import type { ComponentManifest } from "@devblocks/core";
import { registry } from "../catalog.ts";
import { SAMPLE_COMMUNITY_MANIFESTS } from "../community/index.ts";
import type { CommunityArtifactManifest } from "../types/index.ts";

export type CatalogItem =
  | { kind: "built-in"; component: ComponentManifest }
  | { kind: "community"; manifest: CommunityArtifactManifest };

export function listUnifiedCatalog(
  communityManifests: CommunityArtifactManifest[] = SAMPLE_COMMUNITY_MANIFESTS,
): CatalogItem[] {
  return [
    ...registry.map((component) => ({ kind: "built-in" as const, component })),
    ...communityManifests.map((manifest) => ({ kind: "community" as const, manifest })),
  ];
}
