// @vitest-environment node
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { afterEach, describe, expect, it } from "vitest";
import { emptyProfile, getTheme } from "@devblocks/core";
import {
  analyzeCoverage,
  BUNDLED_FONT_FILES,
  clearSvgCache,
  CYRILLIC_PACK,
  GREEK_PACK,
  LATIN_PACK,
  registerFontPack,
  renderToSvg,
  setEmojiProvider,
  unregisterFontPack,
  type FontPack,
} from "@devblocks/renderer-svg";
import { useNodeAssets } from "@devblocks/renderer-svg/node";
import { woffCodepoints } from "./cmap";

const req = createRequire(import.meta.url);
const covered = (p: FontPack) =>
  p.ranges.flatMap((r) =>
    typeof r === "number" ? [r] : Array.from({ length: r[1] - r[0] + 1 }, (_, i) => r[0] + i),
  );

afterEach(() => {
  unregisterFontPack("cyrillic");
  unregisterFontPack("greek");
  setEmojiProvider(null);
  clearSvgCache();
});

describe("font packs", () => {
  it.each([LATIN_PACK, CYRILLIC_PACK, GREEK_PACK])(
    "$id ranges match real glyphs in every file",
    (pack) => {
      for (const f of pack.files) {
        const cps = woffCodepoints(readFileSync(req.resolve(`${f.pkg}/files/${f.file}`)));
        const missing = covered(pack).filter((c) => c !== 0 && !cps.has(c));
        expect(missing, f.file).toEqual([]);
      }
    },
  );

  it("bundles only small packs by default", () => {
    expect(BUNDLED_FONT_FILES.every((f) => f.file.endsWith(".woff"))).toBe(true);
    expect(analyzeCoverage("Привет").packs).toEqual(["latin"]);
  });

  it("selects optional packs only when text needs them", () => {
    registerFontPack(CYRILLIC_PACK);
    registerFontPack(GREEK_PACK);
    expect(analyzeCoverage("Hello").packs).toEqual(["latin"]);
    expect(analyzeCoverage("Привет Ωμέγα").packs).toEqual(["latin", "cyrillic", "greek"]);
    expect(analyzeCoverage("你好").missing).toEqual(["你", "好"]);
  });

  it("renders Cyrillic glyphs with the pack and reports them missing without it", async () => {
    useNodeAssets();
    const without = await renderToSvg(
      "profile-hero",
      { name: "Иван" },
      emptyProfile,
      getTheme("nord"),
    );
    expect(without.fonts.missing).toContain("И");
    registerFontPack(CYRILLIC_PACK);
    clearSvgCache();
    const withPack = await renderToSvg(
      "profile-hero",
      { name: "Иван" },
      emptyProfile,
      getTheme("nord"),
    );
    expect(withPack.fonts.packs).toContain("cyrillic");
    expect(withPack.fonts.missing).toEqual([]);
    expect(withPack.svg).not.toBe(without.svg);
    expect(withPack.svg.length).toBeGreaterThan(without.svg.length);
  });

  it("degrades gracefully for CJK with no pack: renders, reports missing", async () => {
    useNodeAssets();
    const r = await renderToSvg("profile-hero", { name: "山田" }, emptyProfile, getTheme("nord"));
    expect(r.svg.startsWith("<svg")).toBe(true);
    expect(r.fonts.missing).toEqual(["山", "田"]);
  });

  it("uses only a local emoji provider, and only raster data URLs", async () => {
    useNodeAssets();
    const png =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    setEmojiProvider(() => png);
    const r = await renderToSvg("profile-hero", { name: "Ada 🚀" }, emptyProfile, getTheme("nord"));
    expect(r.fonts.emoji).toEqual(["🚀"]);
    expect(r.svg).toContain("data:image/png;base64");
  });
});
