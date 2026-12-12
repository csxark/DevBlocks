import { describe, expect, it } from "vitest";
import * as C from "@/playground/composition";
import { buildExport, zipBundle } from "@/export/composition";
import { MODE_WIDTH } from "@/components/playground/Canvas";
import { defaultProfile } from "@/profile/defaults";
import type { PlaygroundBlock } from "@devblocks/core";

const b = (id: string, slug = "profile-hero"): PlaygroundBlock => ({
  id,
  slug,
  themeId: "nord",
  config: { background: "grid", accent: "" },
});

describe("composition operations", () => {
  it("reorders blocks and ignores moves past the ends", () => {
    const bs = [b("a"), b("b"), b("c")];
    expect(C.moveBlock(bs, "c", -1).map((x) => x.id)).toEqual(["a", "c", "b"]);
    expect(C.moveBlock(bs, "a", -1)).toBe(bs);
  });
  it("duplicates right after the source with an independent config", () => {
    const out = C.duplicateBlock([b("a"), b("b")], "a", "a2");
    expect(out.map((x) => x.id)).toEqual(["a", "a2", "b"]);
    expect(out[1]!.config).not.toBe(out[0]!.config);
  });
  it("selection-safe removal and prop clearing", () => {
    expect(C.removeBlock([b("a"), b("b")], "a").map((x) => x.id)).toEqual(["b"]);
    const set = C.setProp([b("a")], "a", "name", "X");
    expect(C.clearProp(set, "a", "name")[0]!.config).not.toHaveProperty("name");
  });
  it("theme switching updates one block or all", () => {
    const bs = [b("a"), b("b")];
    expect(C.setBlockTheme(bs, "a", "dracula").map((x) => x.themeId)).toEqual(["dracula", "nord"]);
    expect(C.setAllThemes(bs, "dracula").every((x) => x.themeId === "dracula")).toBe(true);
  });
});

describe("undo and redo", () => {
  it("undoes and redoes changes in order", () => {
    let h = C.createHistory([b("a")]);
    h = C.commit(h, [b("a"), b("b")], null, 0);
    h = C.commit(h, [b("a"), b("b"), b("c")], null, 10_000);
    h = C.undo(h);
    expect(h.present.map((x) => x.id)).toEqual(["a", "b"]);
    h = C.undo(h);
    expect(h.present.map((x) => x.id)).toEqual(["a"]);
    h = C.redo(h);
    expect(h.present.map((x) => x.id)).toEqual(["a", "b"]);
  });
  it("merges rapid edits to the same field into one step", () => {
    let h = C.createHistory([b("a")]);
    h = C.commit(h, C.setProp(h.present, "a", "name", "A"), "a:name", 1000);
    h = C.commit(h, C.setProp(h.present, "a", "name", "Ab"), "a:name", 1300);
    expect(h.past).toHaveLength(1);
    expect(C.undo(h).present[0]!.config).not.toHaveProperty("name");
  });
  it("a new change clears the redo stack", () => {
    let h = C.commit(C.createHistory([]), [b("a")], null, 0);
    h = C.undo(h);
    h = C.commit(h, [b("z")], null, 5000);
    expect(h.future).toHaveLength(0);
  });
});

describe("local persistence", () => {
  it("round-trips the library through JSON", () => {
    const c = C.makeComposition("Mine", [b("a")], "c1");
    const lib: C.Library = { version: 2, activeId: "c1", compositions: [c] };
    expect(C.parseLibrary(JSON.parse(JSON.stringify(lib)))).toEqual(lib);
  });
  it("migrates the Phase 1 format and drops its sample values", () => {
    const lib = C.parseLibrary(undefined, {
      blocks: [{ ...b("a"), config: { name: "Ada Okafor" } }],
      selectedId: "a",
    });
    expect(lib?.compositions[0]!.blocks[0]!.config).toEqual({});
  });
  it("rejects corrupt data", () => {
    expect(C.parseLibrary({ version: 2, activeId: "x", compositions: [] })).toBeNull();
  });
  it("instances keep order and convert back", () => {
    const bs = [b("a"), b("b", "skill-matrix")];
    const inst = C.toInstances(bs);
    expect(inst.map((i) => i.order)).toEqual([0, 1]);
    expect(C.fromInstances([...inst].reverse())).toEqual(bs);
  });
});

describe("composition export", () => {
  const bs = [b("a"), b("b", "developer-stats")];
  const sampleProfile = { ...defaultProfile, displayName: "Ada Lovelace", username: "ada" };
  it("README references relative SVG assets with alt text, one per block", async () => {
    const out = await buildExport(bs, sampleProfile, { assetDir: "assets/profile" });
    expect(out.assets.map((a) => a.path)).toEqual([
      "assets/profile/profile-hero.svg",
      "assets/profile/developer-stats.svg",
    ]);
    expect(out.readme).toContain("![Ada Lovelace — @ada](./assets/profile/profile-hero.svg)");
    expect(out.readme).toContain("Sample data · not live");
  });
  it("defaults to assets/devblocks and numbers repeated components in order", async () => {
    const out = await buildExport([b("a"), b("b", "skill-matrix"), b("c")], defaultProfile);
    expect(out.assets.map((a) => a.path)).toEqual([
      "assets/devblocks/profile-hero.svg",
      "assets/devblocks/skill-matrix.svg",
      "assets/devblocks/profile-hero-2.svg",
    ]);
  });
  it("uses the current profile data", async () => {
    const out = await buildExport(bs, { ...defaultProfile, displayName: "Changed" });
    expect(out.assets[0]!.svg).toContain("Changed");
    expect(out.react).toContain('name="Changed"');
  });
  it("is deterministic, including the zip", async () => {
    const a = await buildExport(bs, defaultProfile);
    expect(await buildExport(bs, defaultProfile)).toEqual(a);
    expect(zipBundle(a)).toEqual(zipBundle(a));
  });
});

describe("mobile preview", () => {
  it("simulates a 375px phone width", () => {
    expect(MODE_WIDTH.mobile).toBe(375);
  });
});
