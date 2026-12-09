// @vitest-environment node
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { localFontLoader } from "../src/node/index.ts";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "devblocks-rsvg-node-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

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

  it("loads valid local font files safely and rejects missing, directory, and oversized candidates", async () => {
    const dir = await makeTempDir();
    const validFont = path.join(dir, "valid.woff");
    const fontBytes = new Uint8Array([0x77, 0x4f, 0x46, 0x46, 1, 2, 3, 4]);
    await writeFile(validFont, fontBytes);

    const subDir = path.join(dir, "dir.woff");
    await mkdir(subDir);

    const oversized = path.join(dir, "oversized.woff");
    await writeFile(oversized, Buffer.alloc(4_000_005, 0x61));

    const fontMeta = (file: string) => ({
      pkg: "local",
      file,
      family: "Local",
      weight: 400 as const,
      style: "normal" as const,
    });

    const loadValid = localFontLoader({ "valid.woff": validFont });
    const ab = await loadValid(fontMeta("valid.woff"));
    expect(new Uint8Array(ab)).toEqual(fontBytes);

    await expect(loadValid(fontMeta("other.woff"))).rejects.toThrow("No local path configured");

    const loadMissing = localFontLoader({ "missing.woff": path.join(dir, "nope.woff") });
    await expect(loadMissing(fontMeta("missing.woff"))).rejects.toThrow("was not found");

    const loadDir = localFontLoader({ "dir.woff": subDir });
    await expect(loadDir(fontMeta("dir.woff"))).rejects.toThrow("was not found");

    const loadOversized = localFontLoader({ "oversized.woff": oversized });
    await expect(loadOversized(fontMeta("oversized.woff"))).rejects.toThrow("was not found");
  });

  it("rejects symlinks in localFontLoader", async ({ skip }) => {
    const dir = await makeTempDir();
    const outside = await makeTempDir();
    const target = path.join(outside, "real.woff");
    await writeFile(target, new Uint8Array([0x77, 0x4f, 0x46, 0x46]));

    const link = path.join(dir, "linked.woff");
    try {
      await symlink(target, link);
    } catch (e) {
      if ((e as NodeJS.ErrnoException)?.code === "EPERM") {
        skip("Creating symlinks is not permitted for this Windows account.");
      }
      throw e;
    }

    const loader = localFontLoader({ "linked.woff": link });
    await expect(
      loader({ pkg: "local", file: "linked.woff", family: "Local", weight: 400, style: "normal" }),
    ).rejects.toThrow("was not found");
  });
});
