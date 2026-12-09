// @vitest-environment node
import { describe, expect, it } from "vitest";

describe("@devblocks/core in Node", () => {
  it("loads and renders without browser globals", async () => {
    expect(typeof (globalThis as { window?: unknown }).window).toBe("undefined");
    expect(typeof (globalThis as { localStorage?: unknown }).localStorage).toBe("undefined");
    const core = { ...(await import("../src/index.ts")), ...(await import("@devblocks/core")) };
    const { useNodeFonts } = await import("../src/node/index.ts");
    useNodeFonts();
    const r = await core.renderToSvg(
      "profile-hero",
      { displayName: "Node" },
      {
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
      },
      core.getTheme("nord"),
    );
    expect(core.validateSvg(r.svg).valid).toBe(true);
  });

  it("exposes all eight components through @devblocks/registry", async () => {
    const reg = await import("@devblocks/registry");
    expect(reg.manifests().map((m) => m.slug)).toHaveLength(8);
    expect(JSON.parse(JSON.stringify(reg.manifests()))).toEqual(reg.manifests());
  });
});
