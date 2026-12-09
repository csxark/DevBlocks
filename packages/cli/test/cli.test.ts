// @vitest-environment node
import { mkdir, readFile, readdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { buildExport } from "@/export/composition";
import { validateSvg } from "@devblocks/renderer-svg";
import { registerNodeAssets } from "@devblocks/renderer-svg/node";
import { emptyProfile, parseConfig } from "../src/config";
import { answers, cli, tempProject } from "./helpers";

beforeAll(() => registerNodeAssets());

let cleanups: (() => Promise<void>)[] = [];
afterEach(async () => {
  await Promise.all(cleanups.map((c) => c()));
  cleanups = [];
});
async function project() {
  const p = await tempProject();
  cleanups.push(p.cleanup);
  return p.dir;
}
const readJson = async (f: string) => JSON.parse(await readFile(f, "utf8"));

const profile = {
  displayName: "Ada Lovelace",
  username: "ada",
  tagline: "Analytical engines",
  skills: ["TypeScript", "Rust"],
  projects: [
    {
      name: "engine",
      description: "Difference engine",
      url: "https://github.com/ada/engine",
      tags: ["Rust"],
    },
  ],
};

async function ready(components = "profile-hero,skill-matrix", theme = "github-dark") {
  const dir = await project();
  expect(
    (await cli(dir, ["init", "--defaults", "--theme", theme, "--components", components])).code,
  ).toBe(0);
  await writeFile(path.join(dir, "devblocks.profile.json"), JSON.stringify(profile));
  return dir;
}

describe("init", () => {
  it("creates config, a blank profile and the output folder with --defaults", async () => {
    const dir = await project();
    const r = await cli(dir, ["init", "--defaults"]);
    expect(r.code).toBe(0);
    const config = await readJson(path.join(dir, "devblocks.config.json"));
    expect(config).toMatchObject({
      version: 1,
      theme: "github-dark",
      profile: "./devblocks.profile.json",
      output: { directory: "./assets/devblocks" },
    });
    expect(config.components.map((c: { id: string }) => c.id)).toEqual(["profile-hero"]);
    const p = await readJson(path.join(dir, "devblocks.profile.json"));
    expect(p.skills).toEqual([]);
    expect(p.projects).toEqual([]);
    expect(p.displayName).toBe("");
    expect(await readdir(path.join(dir, "assets"))).toContain("devblocks");
  });

  it("uses defaults without prompting when not in a terminal", async () => {
    const dir = await project();
    const r = await cli(dir, ["init"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("Not running in a terminal");
  });

  it("asks questions interactively", async () => {
    const dir = await project();
    const r = await cli(
      dir,
      ["init"],
      answers(["Grace Hopper", "@grace", "nord", "terminal-intro, skill-matrix"]),
    );
    expect(r.code).toBe(0);
    const config = await readJson(path.join(dir, "devblocks.config.json"));
    expect(config.theme).toBe("nord");
    expect(config.components.map((c: { id: string }) => c.id)).toEqual([
      "terminal-intro",
      "skill-matrix",
    ]);
    expect(await readJson(path.join(dir, "devblocks.profile.json"))).toMatchObject({
      displayName: "Grace Hopper",
      username: "grace",
      githubUrl: "https://github.com/grace",
    });
  });

  it("refuses to overwrite an existing config", async () => {
    const dir = await project();
    await cli(dir, ["init", "--defaults"]);
    expect((await cli(dir, ["init", "--defaults"])).code).toBe(1);
  });

  it("rejects unknown themes and components", async () => {
    expect((await cli(await project(), ["init", "--defaults", "--theme", "solarized"])).code).toBe(
      1,
    );
    expect((await cli(await project(), ["init", "--defaults", "--components", "hero"])).code).toBe(
      1,
    );
  });

  it("writes nothing with --dry-run", async () => {
    const dir = await project();
    expect((await cli(dir, ["init", "--defaults", "--dry-run"])).code).toBe(0);
    expect(await readdir(dir)).toEqual([]);
  });
});

describe("add / remove / list", () => {
  it("adds several components in order and prevents duplicates", async () => {
    const dir = await ready("profile-hero");
    expect(
      (await cli(dir, ["add", "skill-matrix", "project-showcase", "terminal-intro"])).code,
    ).toBe(0);
    const dup = await cli(dir, ["add", "skill-matrix"]);
    expect(dup.code).toBe(0);
    expect(dup.err).toContain("already installed");
    const ids = (await readJson(path.join(dir, "devblocks.config.json"))).components.map(
      (c: { id: string }) => c.id,
    );
    expect(ids).toEqual(["profile-hero", "skill-matrix", "project-showcase", "terminal-intro"]);
  });

  it("accepts namespaced ids and refuses unknown ones", async () => {
    const dir = await ready("profile-hero");
    expect((await cli(dir, ["add", "devblocks/maintainer-card"])).code).toBe(0);
    const bad = await cli(dir, ["add", "skills"]);
    expect(bad.code).toBe(1);
    expect(bad.err).toContain("skill-matrix");
  });

  it("--overwrite resets an installed component's props", async () => {
    const dir = await ready("profile-hero");
    const f = path.join(dir, "devblocks.config.json");
    const c = await readJson(f);
    c.components[0].props = { tagline: "x" };
    await writeFile(f, JSON.stringify(c));
    await cli(dir, ["add", "profile-hero", "--overwrite"]);
    expect((await readJson(f)).components[0].props).toEqual({});
  });

  it("add --dry-run leaves the config untouched", async () => {
    const dir = await ready("profile-hero");
    const before = await readFile(path.join(dir, "devblocks.config.json"), "utf8");
    await cli(dir, ["add", "skill-matrix", "--dry-run"]);
    expect(await readFile(path.join(dir, "devblocks.config.json"), "utf8")).toBe(before);
  });

  it("removes only the named component", async () => {
    const dir = await ready("profile-hero,skill-matrix,terminal-intro");
    expect((await cli(dir, ["remove", "skill-matrix"])).code).toBe(0);
    expect(
      (await readJson(path.join(dir, "devblocks.config.json"))).components.map(
        (c: { id: string }) => c.id,
      ),
    ).toEqual(["profile-hero", "terminal-intro"]);
    expect((await cli(dir, ["remove", "skill-matrix"])).code).toBe(1);
  });

  it("lists all eight built-in components", async () => {
    const r = await cli(await project(), ["list", "--json"]);
    const { components } = JSON.parse(r.out);
    expect(components).toHaveLength(8);
    expect(components[0]).toHaveProperty("targets");
    const inst = await cli(await ready("terminal-intro"), ["list", "--installed", "--json"]);
    expect(JSON.parse(inst.out).installed.map((c: { id: string }) => c.id)).toEqual([
      "terminal-intro",
    ]);
  });
});

describe("validate", () => {
  it("passes a filled-in project", async () => {
    const r = await cli(await ready(), ["validate", "--json"]);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out).ok).toBe(true);
  });

  it("reports unknown components, themes, bad props and unsafe paths", async () => {
    const dir = await ready();
    await writeFile(
      path.join(dir, "devblocks.config.json"),
      JSON.stringify({
        version: 1,
        theme: "nope",
        output: { directory: "../outside" },
        components: [
          { id: "hero-banner", props: {} },
          { id: "skill-matrix", props: { columns: "three", bogus: 1 } },
        ],
      }),
    );
    const r = await cli(dir, ["validate", "--json"]);
    expect(r.code).toBe(1);
    const msgs = JSON.parse(r.out)
      .issues.map((i: { message: string }) => i.message)
      .join("\n");
    expect(msgs).toContain("Unknown theme “nope”");
    expect(msgs).toContain("Unknown component “hero-banner”");
    expect(msgs).toContain("outside the project folder");
    expect(msgs).toContain("no property “bogus”");
  });

  it("handles malformed JSON, wrong shapes and future versions", async () => {
    const dir = await ready();
    const f = path.join(dir, "devblocks.config.json");
    await writeFile(f, "{ not json");
    expect((await cli(dir, ["validate"])).err).toContain("not valid JSON");
    await writeFile(f, JSON.stringify({ version: 2, theme: "nord" }));
    expect((await cli(dir, ["validate"])).err).toContain("newer DevBlocks CLI");
    await writeFile(f, JSON.stringify({ version: 1, theme: "nord", components: "all" }));
    expect((await cli(dir, ["validate"])).code).toBe(1);
  });

  it("keeps order, disabled entries and theme overrides when parsing", () => {
    const r = parseConfig({
      version: 1,
      theme: "nord",
      components: [
        { id: "b", enabled: false },
        { id: "a", theme: "dracula", props: { x: 1 } },
      ],
    });
    expect(r.ok && r.value.components).toEqual([
      { id: "b", enabled: false, props: {} },
      { id: "a", enabled: true, theme: "dracula", props: { x: 1 } },
    ]);
    expect(parseConfig({ version: 0, theme: "nord" }).ok).toBe(false);
  });

  it("works when run with no project", async () => {
    const r = await cli(await project(), ["validate"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("devblocks init");
  });
});

describe("build", () => {
  it("writes valid SVGs named by slug, numbering repeats, skipping disabled", async () => {
    const dir = await ready("profile-hero,skill-matrix,terminal-intro");
    const f = path.join(dir, "devblocks.config.json");
    const c = await readJson(f);
    c.components.push({
      id: "profile-hero",
      enabled: true,
      theme: "github-light",
      props: { tagline: "Second" },
    });
    c.components[2].enabled = false;
    await writeFile(f, JSON.stringify(c));
    const r = await cli(dir, ["build", "--json"]);
    expect(r.code).toBe(0);
    const files = (await readdir(path.join(dir, "assets/devblocks")))
      .filter((x) => x.endsWith(".svg"))
      .sort();
    expect(files).toEqual(["profile-hero-2.svg", "profile-hero.svg", "skill-matrix.svg"]);
    for (const file of files) {
      const svg = await readFile(path.join(dir, "assets/devblocks", file), "utf8");
      expect(validateSvg(svg).errors).toEqual([]);
    }
    expect(
      JSON.parse(r.out).items.find((i: { id: string }) => i.id === "terminal-intro").status,
    ).toBe("skipped");
  });

  it("applies the configured theme", async () => {
    const dark = await ready("profile-hero", "dracula");
    const light = await ready("profile-hero", "github-light");
    await cli(dark, ["build"]);
    await cli(light, ["build"]);
    const a = await readFile(path.join(dark, "assets/devblocks/profile-hero.svg"), "utf8");
    const b = await readFile(path.join(light, "assets/devblocks/profile-hero.svg"), "utf8");
    expect(a).not.toBe(b);
    expect(a).toContain("#282a36"); // Dracula background token
  });

  it("produces exactly the same SVG as the web app export for the same input", async () => {
    const dir = await ready(
      "profile-hero,skill-matrix,project-showcase,terminal-intro",
      "tokyo-night",
    );
    await cli(dir, ["build"]);
    const blocks = ["profile-hero", "skill-matrix", "project-showcase", "terminal-intro"].map(
      (slug, i) => ({ id: String(i), slug, themeId: "tokyo-night", config: {} }),
    );
    const fullProfile = { ...emptyProfile, ...profile };
    const web = await buildExport(blocks, fullProfile);
    for (const asset of web.assets) {
      expect(await readFile(path.join(dir, asset.path), "utf8")).toBe(asset.svg);
    }
  });

  it("is a no-op the second time and never overwrites a foreign file", async () => {
    const dir = await ready("profile-hero,skill-matrix");
    await mkdir(path.join(dir, "assets/devblocks"), { recursive: true });
    await writeFile(path.join(dir, "assets/devblocks/skill-matrix.svg"), "<svg>mine</svg>");
    const first = await cli(dir, ["build"]);
    expect(first.code).toBe(1);
    expect(await readFile(path.join(dir, "assets/devblocks/skill-matrix.svg"), "utf8")).toBe(
      "<svg>mine</svg>",
    );
    expect((await cli(dir, ["build", "--overwrite"])).code).toBe(0);
    const again = await cli(dir, ["build", "--json"]);
    expect(
      JSON.parse(again.out).items.every((i: { status: string }) => i.status === "unchanged"),
    ).toBe(true);
  });

  it("writes nothing with --dry-run", async () => {
    const dir = await ready();
    expect((await cli(dir, ["build", "--dry-run"])).code).toBe(0);
    expect(await readdir(path.join(dir, "assets/devblocks"))).toEqual([]);
  });

  it("refuses output paths that escape the project", async () => {
    const dir = await ready();
    const f = path.join(dir, "devblocks.config.json");
    const c = await readJson(f);
    for (const bad of ["../escape", "/etc/devblocks", "C:\\\\temp", "assets/../../x"]) {
      c.output.directory = bad;
      await writeFile(f, JSON.stringify(c));
      expect((await cli(dir, ["build"])).code, bad).toBe(1);
    }
  });

  it("refuses output paths that escape via symlinks", async ({ skip }) => {
    const dir = await ready();
    const f = path.join(dir, "devblocks.config.json");
    const c = await readJson(f);
    const outside = await project();
    try {
      await symlink(outside, path.join(dir, "linked"));
    } catch (error) {
      if (process.platform === "win32" && (error as NodeJS.ErrnoException).code === "EPERM") {
        skip("Creating symlinks is not permitted for this Windows account.");
      }
      throw error;
    }
    c.output.directory = "./linked/devblocks";
    await writeFile(f, JSON.stringify(c));
    const r = await cli(dir, ["build"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("symlink");
    expect(await readdir(outside)).toEqual([]);
  });

  it("refuses a profile path outside the project", async () => {
    const dir = await ready();
    const f = path.join(dir, "devblocks.config.json");
    const c = await readJson(f);
    c.profile = "../../etc/passwd";
    await writeFile(f, JSON.stringify(c));
    expect((await cli(dir, ["build"])).code).toBe(1);
  });
});

describe("sync", () => {
  const README =
    "# Hello\n\n[![badge](https://img.shields.io/badge/x-y-green)](https://x.dev)\n\n## Notes\nKeep me.\n";

  it("adds a managed section and preserves everything else", async () => {
    const dir = await ready();
    await writeFile(path.join(dir, "README.md"), README);
    await cli(dir, ["build"]);
    expect((await cli(dir, ["sync", "--yes", "--heading", "About me"])).code).toBe(0);
    const out = await readFile(path.join(dir, "README.md"), "utf8");
    expect(out.startsWith(README)).toBe(true);
    expect(out).toContain("<!-- devblocks:start -->\n");
    expect(out).toContain("## About me");
    expect(out).toContain("![Ada Lovelace — @ada](./assets/devblocks/profile-hero.svg)");
    expect(out).not.toMatch(/<script|<img/i);
  });

  it("replaces only the managed section on later runs", async () => {
    const dir = await ready();
    await writeFile(
      path.join(dir, "README.md"),
      "Top\n<!-- devblocks:start -->\nold\n<!-- devblocks:end -->\nBottom\n",
    );
    await cli(dir, ["sync", "--yes"]);
    const out = await readFile(path.join(dir, "README.md"), "utf8");
    expect(out.startsWith("Top\n<!-- devblocks:start -->")).toBe(true);
    expect(out.endsWith("<!-- devblocks:end -->\nBottom\n")).toBe(true);
    expect(out).not.toContain("old");
  });

  it("--check reports outdated content and --dry-run writes nothing", async () => {
    const dir = await ready();
    await writeFile(path.join(dir, "README.md"), README);
    expect((await cli(dir, ["sync", "--check"])).code).toBe(1);
    expect((await cli(dir, ["sync", "--dry-run"])).code).toBe(0);
    expect(await readFile(path.join(dir, "README.md"), "utf8")).toBe(README);
    await cli(dir, ["sync", "--yes"]);
    expect((await cli(dir, ["sync", "--check"])).code).toBe(0);
  });

  it("needs --yes in CI to change an existing README, and asks interactively", async () => {
    const dir = await ready();
    await writeFile(path.join(dir, "README.md"), README);
    const ci = await cli(dir, ["sync"]);
    expect(ci.code).toBe(1);
    expect(ci.err).toContain("--yes");
    expect((await cli(dir, ["sync"], answers([], [false]))).code).toBe(1);
    expect(await readFile(path.join(dir, "README.md"), "utf8")).toBe(README);
    expect((await cli(dir, ["sync"], answers([], [true]))).code).toBe(0);
  });

  it("creates a README when there is none", async () => {
    const dir = await ready();
    expect((await cli(dir, ["sync"])).code).toBe(0);
    expect(await readFile(path.join(dir, "README.md"), "utf8")).toContain("<!-- devblocks:end -->");
  });

  it("refuses broken markers", async () => {
    const dir = await ready();
    await writeFile(path.join(dir, "README.md"), "<!-- devblocks:start -->\nno end\n");
    expect((await cli(dir, ["sync", "--yes"])).code).toBe(1);
  });
});

describe("program", () => {
  it("prints version and help, and fails on unknown commands", async () => {
    const dir = await project();
    expect((await cli(dir, ["--version"])).out).toBe("0.1.0");
    expect((await cli(dir, ["build", "--help"])).out).toContain("shared Satori engine");
    expect((await cli(dir, ["frobnicate"])).code).toBe(2);
  });

  it("--quiet prints nothing on success", async () => {
    const dir = await project();
    const r = await cli(dir, ["init", "--defaults", "--quiet"]);
    expect(r.code).toBe(0);
    expect(r.out).toBe("");
    expect(r.err).toBe("");
  });
});
