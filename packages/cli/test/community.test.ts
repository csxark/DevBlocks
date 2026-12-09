// @vitest-environment node
import { cp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  SAMPLE_PRESETS,
  SAMPLE_REGISTRY_INDEX,
  manifestPathForSample,
  serializeManifestCanonical,
  sha256Hex,
} from "@devblocks/registry";
import { registerNodeAssets } from "@devblocks/renderer-svg/node";
import { validateSvg } from "@devblocks/renderer-svg";
import { answers, cli, tempProject } from "./helpers.ts";

beforeAll(() => registerNodeAssets());

let cleanups: (() => Promise<void>)[] = [];
afterEach(async () => {
  vi.unstubAllGlobals();
  await Promise.all(cleanups.map((c) => c()));
  cleanups = [];
});

async function project() {
  const p = await tempProject();
  cleanups.push(p.cleanup);
  return p.dir;
}

const profile = {
  displayName: "Samira Patel",
  username: "samirap",
  tagline: "Systems engineer",
  skills: ["TypeScript", "Rust", "Go"],
  projects: [
    {
      name: "forge",
      description: "Fast static builder",
      url: "https://github.com/samirap/forge",
      tags: ["Rust"],
    },
  ],
  contributions: [
    {
      project: "devblocks",
      description: "Registry validator",
      url: "https://github.com/example/devblocks",
    },
  ],
};

describe("CLI community registry commands", () => {
  it("lists built-in local examples, searches, and inspects artifacts", async () => {
    const dir = await project();
    const listRes = await cli(dir, ["list", "--community", "--json"]);
    expect(listRes.code).toBe(0);
    const listData = JSON.parse(listRes.out);
    expect(listData.artifacts.length).toBeGreaterThanOrEqual(6);

    const searchRes = await cli(dir, ["search", "neon", "--json"]);
    expect(searchRes.code).toBe(0);
    expect(
      JSON.parse(searchRes.out).items.map((i: { entry: { id: string } }) => i.entry.id),
    ).toEqual(["community.neon-profile"]);

    const inspectRes = await cli(dir, ["inspect", "community.neon-profile", "--json"]);
    expect(inspectRes.code).toBe(0);
    const insp = JSON.parse(inspectRes.out);
    expect(insp.status).toBe("available");
    expect(insp.integrityNote).toContain("content consistency");
  });

  it("installs preset and composition, pins devblocks.lock.json, and builds/syncs strictly offline", async () => {
    const dir = await project();
    expect(
      (await cli(dir, ["init", "--defaults", "--username", "samirap", "--name", "Samira Patel"]))
        .code,
    ).toBe(0);
    await writeFile(path.join(dir, "devblocks.profile.json"), JSON.stringify(profile));

    const addPreset = await cli(dir, ["add", "community:community.neon-profile", "--yes"]);
    expect(addPreset.code).toBe(0);

    const addComp = await cli(dir, ["add", "community:community.developer-portfolio", "--yes"]);
    expect(addComp.code).toBe(0);

    const lock = JSON.parse(await readFile(path.join(dir, "devblocks.lock.json"), "utf8"));
    expect(lock.lockfileVersion).toBe(1);
    expect(lock.entries.map((e: { artifactId: string }) => e.artifactId)).toEqual([
      "community.neon-profile",
      "community.developer-portfolio",
    ]);

    // Ensure build, validate, and sync NEVER contact the network
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("Network must not be called offline");
      }),
    );

    const val = await cli(dir, ["validate"]);
    expect(val.code).toBe(0);

    const buildRes = await cli(dir, ["build"]);
    expect(buildRes.code).toBe(0);

    const neonSvg = await readFile(
      path.join(dir, "assets", "devblocks", "neon-profile.svg"),
      "utf8",
    );
    expect(validateSvg(neonSvg).valid).toBe(true);

    const compHeroSvg = await readFile(
      path.join(dir, "assets", "devblocks", "developer-portfolio-1-profile-hero.svg"),
      "utf8",
    );
    const compSkillSvg = await readFile(
      path.join(dir, "assets", "devblocks", "developer-portfolio-2-skill-matrix.svg"),
      "utf8",
    );
    expect(validateSvg(compHeroSvg).valid).toBe(true);
    expect(validateSvg(compSkillSvg).valid).toBe(true);

    const syncRes = await cli(dir, ["sync", "--yes"]);
    expect(syncRes.code).toBe(0);
    const readme = await readFile(path.join(dir, "README.md"), "utf8");
    expect(readme).toContain("./assets/devblocks/neon-profile.svg");
    expect(readme).toContain("./assets/devblocks/developer-portfolio-1-profile-hero.svg");

    // Removing cleans config, lockfile, and manifest while preserving SVGs
    const rmRes = await cli(dir, ["remove", "community.neon-profile", "--yes"]);
    expect(rmRes.code).toBe(0);
    const lockAfter = JSON.parse(await readFile(path.join(dir, "devblocks.lock.json"), "utf8"));
    expect(lockAfter.entries.map((e: { artifactId: string }) => e.artifactId)).toEqual([
      "community.developer-portfolio",
    ]);
    expect(
      await readFile(path.join(dir, "assets", "devblocks", "neon-profile.svg"), "utf8"),
    ).toContain("<svg");
  });

  it("detects tampered local manifests against devblocks.lock.json", async () => {
    const dir = await project();
    await cli(dir, ["init", "--defaults", "--username", "samirap", "--name", "Samira Patel"]);
    await writeFile(path.join(dir, "devblocks.profile.json"), JSON.stringify(profile));
    await cli(dir, ["add", "community:community.neon-profile", "--yes"]);

    const manifestFile = path.join(
      dir,
      ".devblocks",
      "community",
      "community.neon-profile.manifest.json",
    );
    const orig = await readFile(manifestFile, "utf8");
    await writeFile(manifestFile, orig.replace("Neon Profile Hero", "Tampered Local Name"));

    const val = await cli(dir, ["validate"]);
    expect(val.code).toBe(1);
    expect(val.err).toContain("SHA-256 mismatch");
  });

  it("manages remote HTTPS registries, rejects localhost/HTTP URLs, and requires explicit update approval", async () => {
    const dir = await project();
    await cli(dir, ["init", "--defaults", "--username", "samirap", "--name", "Samira Patel"]);
    await writeFile(path.join(dir, "devblocks.profile.json"), JSON.stringify(profile));

    // Reject localhost / HTTP
    expect(
      (await cli(dir, ["registry", "add", "bad-local", "https://localhost/registry.json"])).code,
    ).toBe(1);
    expect(
      (await cli(dir, ["registry", "add", "bad-http", "http://example.org/registry.json"])).code,
    ).toBe(1);

    const v1Manifest = structuredClone(SAMPLE_PRESETS[0]!);
    v1Manifest.version = "1.0.0";
    v1Manifest.origin = { registryId: "mock-community", registryName: "Mock Community" };
    const v1Text = serializeManifestCanonical(v1Manifest);

    const v2Manifest = structuredClone(v1Manifest);
    v2Manifest.version = "1.1.0";
    v2Manifest.props = { ...v2Manifest.props, tagline: "Updated v1.1 tagline" };
    const v2Text = serializeManifestCanonical(v2Manifest);

    let currentManifestText = v1Text;
    let currentVersion = "1.0.0";

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const u = String(input);
        if (u === "https://registry.example.org/registry.json") {
          const idx = structuredClone(SAMPLE_REGISTRY_INDEX);
          idx.id = "mock-community";
          idx.name = "Mock Community";
          idx.artifacts = [
            {
              ...idx.artifacts[0]!,
              version: currentVersion,
              sha256: sha256Hex(currentManifestText),
              sample: false,
            },
          ];
          idx.artifactCount = 1;
          return new Response(JSON.stringify(idx), { status: 200 });
        }
        if (u === `https://registry.example.org/${manifestPathForSample(v1Manifest)}`) {
          return new Response(currentManifestText, { status: 200 });
        }
        return new Response("Not found", { status: 404 });
      }),
    );

    const addedReg = await cli(dir, [
      "registry",
      "add",
      "mock",
      "https://registry.example.org/registry.json",
    ]);
    expect(addedReg.code).toBe(0);
    expect((await cli(dir, ["registry", "list"])).out).toContain("mock");

    // Install v1.0.0 from remote mock registry
    expect((await cli(dir, ["add", "mock:community.neon-profile", "--yes"])).code).toBe(0);

    // Remote advances to v1.1.0 -> must NOT auto-update without approval
    currentManifestText = v2Text;
    currentVersion = "1.1.0";
    expect((await cli(dir, ["registry", "update"])).code).toBe(0);

    const lockBefore = JSON.parse(await readFile(path.join(dir, "devblocks.lock.json"), "utf8"));
    expect(lockBefore.entries[0].version).toBe("1.0.0");

    // Non-interactive update without --yes does not apply
    const declined = await cli(dir, ["update", "community.neon-profile"]);
    expect(declined.code).toBe(1);

    // Interactive decline preserves v1.0.0
    const promptDecline = await cli(
      dir,
      ["update", "community.neon-profile"],
      answers([], [false]),
    );
    expect(promptDecline.code).toBe(1);

    // Approved update applies v1.1.0 and preserves user props in devblocks.config.json
    const cfgFile = path.join(dir, "devblocks.config.json");
    const cfg = JSON.parse(await readFile(cfgFile, "utf8"));
    cfg.components[1].props = { tagline: "User custom tagline" };
    await writeFile(cfgFile, JSON.stringify(cfg, null, 2));

    const updated = await cli(dir, ["update", "community.neon-profile", "--yes"]);
    expect(updated.code).toBe(0);
    const lockAfter = JSON.parse(await readFile(path.join(dir, "devblocks.lock.json"), "utf8"));
    expect(lockAfter.entries[0].version).toBe("1.1.0");
    const cfgAfter = JSON.parse(await readFile(cfgFile, "utf8"));
    expect(cfgAfter.components[1].props.tagline).toBe("User custom tagline");

    expect((await cli(dir, ["registry", "remove", "mock"])).code).toBe(0);
  });

  it("validates local registry and single-component directories via `registry validate`", async () => {
    const dir = await project();
    const examplesSrc = path.resolve(__dirname, "../../../examples/community-registry");
    const dest = path.join(dir, "examples");
    await cp(examplesSrc, dest, { recursive: true });

    const okBundle = await cli(dir, ["registry", "validate", "./examples"]);
    expect(okBundle.code).toBe(0);

    const okSingle = await cli(dir, ["registry", "validate", "./examples/starter-preset"]);
    expect(okSingle.code).toBe(0);

    // Corrupt a manifest inside bundle to verify hash/security check catches it
    const badManifest = path.join(
      dest,
      "components",
      "profile-presets",
      "neon-profile",
      "manifest.json",
    );
    const raw = await readFile(badManifest, "utf8");
    await writeFile(badManifest, raw.replace("Cyberpunk", "<script>alert(1)</script>"));
    const badBundle = await cli(dir, ["registry", "validate", "./examples"]);
    expect(badBundle.code).toBe(1);

    await rm(dest, { recursive: true, force: true });
    await mkdir(dest);
    expect((await cli(dir, ["registry", "validate", "./examples"])).code).toBe(1);
  });

  it("blocks path traversal and symlink escapes when validating or loading community manifests", async ({
    skip,
  }) => {
    const dir = await project();
    await cli(dir, ["init", "--defaults", "--username", "samirap", "--name", "Samira Patel"]);
    await writeFile(path.join(dir, "devblocks.profile.json"), JSON.stringify(profile));

    // Traversal & absolute paths always rejected on every platform
    expect((await cli(dir, ["registry", "validate", "../outside"])).code).toBe(1);
    expect((await cli(dir, ["registry", "validate", path.resolve(dir, "..")])).code).toBe(1);

    const outside = await project();
    await writeFile(
      path.join(outside, "manifest.json"),
      serializeManifestCanonical(SAMPLE_PRESETS[0]!),
    );
    const linked = path.join(dir, "linked-manifest");
    try {
      await symlink(outside, linked);
    } catch (error) {
      if (process.platform === "win32" && (error as NodeJS.ErrnoException).code === "EPERM") {
        skip(
          "Symlink creation requires elevated privileges on this Windows host; runs unconditionally on Linux CI.",
        );
      }
      throw error;
    }

    const res = await cli(dir, ["registry", "validate", "./linked-manifest"]);
    expect(res.code).toBe(1);
    expect(res.err).toContain("symlink");
  });

  it("prevents duplicates, enforces dry-run, and blocks breaking major or incompatible updates", async () => {
    const dir = await project();
    await cli(dir, ["init", "--defaults", "--username", "samirap", "--name", "Samira Patel"]);
    await writeFile(path.join(dir, "devblocks.profile.json"), JSON.stringify(profile));

    // --dry-run does not create lockfile or modify config
    const dryAdd = await cli(dir, [
      "add",
      "community:community.neon-profile",
      "--dry-run",
      "--yes",
    ]);
    expect(dryAdd.code).toBe(0);
    const cfgAfterDry = JSON.parse(await readFile(path.join(dir, "devblocks.config.json"), "utf8"));
    expect(cfgAfterDry.components.map((c: { id: string }) => c.id)).toEqual(["profile-hero"]);

    // Install multiple community components + prevent duplicate
    expect(
      (
        await cli(dir, [
          "add",
          "community:community.neon-profile",
          "community:community.minimal-stats",
          "--yes",
        ])
      ).code,
    ).toBe(0);
    const dup = await cli(dir, ["add", "community:community.neon-profile", "--yes"]);
    expect(dup.code).toBe(0);
    expect(dup.err).toContain("already installed");

    // Configure mock registry with breaking 2.0.0 and incompatible 2.1.0 versions
    const m2 = structuredClone(SAMPLE_PRESETS[0]!);
    m2.version = "2.0.0";
    m2.origin = { registryId: "breaking-reg", registryName: "Breaking Reg" };
    let servedManifest = serializeManifestCanonical(m2);
    let servedVersion = "2.0.0";
    let servedCompat = m2.compatibility;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const u = String(input);
        if (u === "https://breaking.example.org/registry.json") {
          const idx = structuredClone(SAMPLE_REGISTRY_INDEX);
          idx.id = "breaking-reg";
          idx.name = "Breaking Reg";
          idx.artifacts = [
            {
              ...idx.artifacts[0]!,
              version: servedVersion,
              compatibility: servedCompat,
              sha256: sha256Hex(servedManifest),
              sample: false,
            },
          ];
          idx.artifactCount = 1;
          return new Response(JSON.stringify(idx), { status: 200 });
        }
        if (u === `https://breaking.example.org/${manifestPathForSample(m2)}`) {
          return new Response(servedManifest, { status: 200 });
        }
        return new Response("Not found", { status: 404 });
      }),
    );

    expect(
      (
        await cli(dir, [
          "registry",
          "add",
          "breaking",
          "https://breaking.example.org/registry.json",
        ])
      ).code,
    ).toBe(0);

    // Breaking major update blocked without --allow-breaking
    const blockedBreaking = await cli(dir, ["update", "community.neon-profile", "--yes"]);
    expect(blockedBreaking.code).toBe(1);
    expect(blockedBreaking.err).toContain("breaking changes");

    // Allowed with --allow-breaking --yes
    expect(
      (await cli(dir, ["update", "community.neon-profile", "--yes", "--allow-breaking"])).code,
    ).toBe(0);
    const lockV2 = JSON.parse(await readFile(path.join(dir, "devblocks.lock.json"), "utf8"));
    expect(
      lockV2.entries.find((e: { artifactId: string }) => e.artifactId === "community.neon-profile")
        .version,
    ).toBe("2.0.0");

    // Incompatible minCoreVersion rejected even with --allow-breaking
    const mIncompat = structuredClone(m2);
    mIncompat.version = "2.1.0";
    mIncompat.compatibility = { ...m2.compatibility, minCoreVersion: "9.0.0" };
    servedManifest = serializeManifestCanonical(mIncompat);
    servedVersion = "2.1.0";
    servedCompat = mIncompat.compatibility;
    expect((await cli(dir, ["registry", "update", "breaking"])).code).toBe(0);
    const rejectedIncompat = await cli(dir, [
      "update",
      "community.neon-profile",
      "--yes",
      "--allow-breaking",
    ]);
    expect(rejectedIncompat.code).toBe(1);
    expect(rejectedIncompat.err).toContain("Requires @devblocks/core >= 9.0.0");
  });
});
