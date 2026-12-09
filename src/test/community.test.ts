import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";
import {
  getAvailableCommunityArtifacts,
  installCommunityManifest,
  resolveCommunityManifest,
  uninstallCommunityManifest,
} from "@/community/store";
import { SAMPLE_COMPOSITIONS, SAMPLE_PRESETS } from "@devblocks/registry";
import { parseLibrary } from "@/playground/composition";

describe("community routes and browser store", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("matches /community, /community/$artifactId, and /community/submit", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const url of ["/community", "/community/community.neon-profile", "/community/submit"]) {
      const matches = router.matchRoutes(url);
      expect(matches.at(-1)?.routeId, url).not.toBe(rootRouteId);
    }
  });

  it("installs, discovers, and uninstalls validated local sample artifacts", async () => {
    const preset = SAMPLE_PRESETS[0]!;
    const resolved = await resolveCommunityManifest(preset.id);
    expect(resolved.ok).toBe(true);
    if (resolved.ok) {
      const res = installCommunityManifest(resolved.manifest, resolved.sha256, resolved.registrySource);
      expect(res.ok).toBe(true);
    }
    const items = getAvailableCommunityArtifacts();
    const installed = items.find((i) => i.entry.id === preset.id);
    expect(installed?.status).toBe("installed");

    uninstallCommunityManifest(preset.id);
    const after = getAvailableCommunityArtifacts().find((i) => i.entry.id === preset.id);
    expect(after?.status).toBe("available");
  });

  it("persists PlaygroundBlock origin metadata across composition serialization", () => {
    const comp = SAMPLE_COMPOSITIONS[0]!;
    const lib = parseLibrary({
      version: 2,
      activeId: "c1",
      compositions: [
        {
          id: "c1",
          name: "Community Portfolio",
          updatedAt: 1234,
          blocks: [
            {
              id: "b1",
              slug: comp.components[0]!.renderer,
              themeId: comp.defaultTheme,
              config: { background: "grid" },
              origin: {
                artifactId: comp.id,
                version: comp.version,
                registryId: comp.origin.registryId,
                kind: "composition",
                presetProps: { background: "grid" },
              },
            },
          ],
        },
      ],
    });
    expect(lib?.compositions[0]?.blocks[0]?.origin?.artifactId).toBe(comp.id);
  });
});
