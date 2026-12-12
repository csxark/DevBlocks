// @vitest-environment node
import { describe, expect, it } from "vitest";
import { XMLParser } from "fast-xml-parser";
import { strFromU8, unzipSync } from "fflate";
import { registry } from "@devblocks/registry";
import { defaultProfile } from "@/profile/defaults";
import { getTheme, themes } from "@devblocks/core";
import { buildExport, zipBundle } from "@/export/composition";
import { renderReact } from "@devblocks/core";
import { resolveConfig } from "@devblocks/core";
import {
  clearSvgCache,
  InvalidConfigurationError,
  RenderError,
  renderToSvg,
  resolveImage,
  svgCacheSize,
  svgRenderers,
  UnknownComponentError,
  validateSvg,
} from "@devblocks/renderer-svg";
import type { ComponentConfiguration, DeveloperProfile, PlaygroundBlock } from "@devblocks/core";

const profile: DeveloperProfile = {
  ...defaultProfile,
  displayName: "Ada Lovelace",
  username: "ada",
  githubUrl: "https://github.com/ada",
  tagline: "Building developer tools",
  bio: "Open-source maintainer.",
  skills: ["TypeScript", "React", "Rust", "Go"],
  projects: [
    {
      name: "devblocks",
      description: "Profile blocks for READMEs",
      url: "https://github.com/devblocks/devblocks",
      tags: ["TypeScript", "Satori"],
    },
  ],
  contributions: [{ project: "vite", description: "docs fixes", url: "" }],
};
const theme = getTheme("github-dark");
const parser = new XMLParser({ ignoreAttributes: false });

/** Real XML parse, not a non-empty check. */
function expectValidSvg(svg: string) {
  const v = validateSvg(svg);
  expect(v.errors).toEqual([]);
  const doc = parser.parse(svg) as { svg?: Record<string, string> };
  expect(doc.svg).toBeDefined();
  expect(Number(doc.svg!["@_width"])).toBeGreaterThan(0);
  expect(Number(doc.svg!["@_height"])).toBeGreaterThan(0);
  return v;
}

const LONG = "A very long description that keeps going ".repeat(30);
const longValues = (c: (typeof registry)[number]): ComponentConfiguration =>
  Object.fromEntries(
    c.properties.filter((p) => ["text", "textarea"].includes(p.type)).map((p) => [p.key, LONG]),
  );
const unicodeValues = (c: (typeof registry)[number]): ComponentConfiguration =>
  Object.fromEntries(
    c.properties
      .filter((p) => ["text", "textarea"].includes(p.type))
      .map((p) => [p.key, "José Müller — Ünïcødé ✓ 日本語 🚀"]),
  );
const emptyValues = (c: (typeof registry)[number]): ComponentConfiguration =>
  Object.fromEntries(
    c.properties
      .filter(
        (p) => p.type === "list" || p.type === "text" || p.type === "textarea" || p.type === "url",
      )
      .map((p) => [p.key, p.type === "list" ? [] : ""]),
  );

describe("renderer registry", () => {
  it("has a Satori renderer for every registry component and nothing else", () => {
    expect([...svgRenderers.keys()].sort()).toEqual(registry.map((c) => c.meta.id).sort());
  });
  it("unknown component ids throw a typed error", async () => {
    await expect(renderToSvg("devblocks/nope", {}, profile, theme)).rejects.toBeInstanceOf(
      UnknownComponentError,
    );
    await expect(renderToSvg("devblocks/nope", {}, profile, theme)).rejects.toMatchObject({
      code: "UNKNOWN_COMPONENT",
    });
  });
});

describe.each(registry.map((c) => [c.meta.slug, c] as const))("%s", (_slug, c) => {
  it("renders defaults to a valid SVG with title and dimensions", async () => {
    const r = await renderToSvg(c.meta.id, {}, profile, theme);
    const v = expectValidSvg(r.svg);
    expect(r.width).toBe(v.width);
    expect(r.viewBox).toBe(`0 0 ${r.width} ${r.height}`);
    expect(r.svg).toContain("<title>");
    expect(r.svg).toContain("<path"); // text drawn as glyph outlines from bundled fonts
    expect(r.componentId).toBe(c.meta.id);
    expect(r.metadata.engine).toBe("satori");
  });
  it("custom properties change the output", async () => {
    const a = await renderToSvg(c.meta.id, {}, profile, theme);
    const b = await renderToSvg(
      c.meta.id,
      { ...c.examples[0]?.props },
      { ...profile, displayName: "Someone Else", username: "someone", skills: ["Python"] },
      theme,
    );
    expect(b.svg).not.toBe(a.svg);
  });
  it("renders with all eight themes, each visually different", async () => {
    const out = await Promise.all(themes.map((t) => renderToSvg(c.meta.id, {}, profile, t)));
    out.forEach((r, i) => {
      expectValidSvg(r.svg);
      expect(r.theme).toBe(themes[i]!.id);
      expect(r.svg).toContain(themes[i]!.tokens.background);
    });
    expect(new Set(out.map((r) => r.svg)).size).toBe(themes.length);
  });
  it("handles missing optional values and empty data", async () => {
    const r = await renderToSvg(
      c.meta.id,
      emptyValues(c),
      { ...defaultProfile, displayName: "", username: "" },
      theme,
    );
    expectValidSvg(r.svg);
  });
  it("handles long text", async () => {
    expectValidSvg((await renderToSvg(c.meta.id, longValues(c), profile, theme)).svg);
  });
  it("handles unicode text", async () => {
    const r = await renderToSvg(c.meta.id, unicodeValues(c), profile, theme);
    expectValidSvg(r.svg);
  });
  it("rejects wrong value types with validation issues instead of crashing", async () => {
    const key =
      c.properties.find((p) => p.type === "boolean" || p.type === "list" || p.type === "number")
        ?.key ?? c.properties[0]!.key;
    const bad = { [key]: { nope: true } } as unknown as ComponentConfiguration;
    const err = await renderToSvg(c.meta.id, bad, profile, theme).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(InvalidConfigurationError);
    expect((err as RenderError).issues.length).toBeGreaterThan(0);
  });
  it("is deterministic across runs and cache clears", async () => {
    const a = await renderToSvg(c.meta.id, {}, profile, theme);
    clearSvgCache();
    const b = await renderToSvg(c.meta.id, {}, profile, theme);
    expect(b.svg).toBe(a.svg);
    expect(b.metadata.hash).toBe(a.metadata.hash);
  });
});

describe("theme mapping", () => {
  it("uses theme tokens rather than hard-coded colors", async () => {
    for (const t of themes) {
      const r = await renderToSvg("profile-hero", { background: "solid" }, profile, t);
      expect(r.svg).toContain(t.tokens.background);
      expect(r.svg).toContain(t.tokens.accent);
    }
  });
});

describe("security", () => {
  it("user text cannot inject script or HTML", async () => {
    const r = await renderToSvg(
      "profile-hero",
      {
        name: `<script>alert(1)</script>`,
        tagline: `"><img src=x onerror=alert(1)><foreignObject>`,
      },
      profile,
      theme,
    );
    expectValidSvg(r.svg);
    expect(r.svg).not.toMatch(/<script|<foreignObject|onerror|<img/i);
  });
  it("validator rejects script, foreignObject, handlers and external references", () => {
    const wrap = (inner: string, attrs = "") =>
      `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10"${attrs}>${inner}</svg>`;
    expect(validateSvg(wrap("<script>alert(1)</script>")).valid).toBe(false);
    expect(validateSvg(wrap("<foreignObject><div/></foreignObject>")).valid).toBe(false);
    expect(validateSvg(wrap("", ' onload="x()"')).valid).toBe(false);
    expect(validateSvg(wrap('<image href="https://evil.example/a.png"/>')).valid).toBe(false);
    expect(validateSvg(wrap('<a href="javascript:alert(1)"/>')).valid).toBe(false);
    expect(validateSvg(wrap('<rect fill="url(https://x/y)"/>')).valid).toBe(false);
    expect(validateSvg(wrap('<rect width="1" height="1"/>')).valid).toBe(true);
  });
  it("validator rejects malformed XML and bad roots", () => {
    expect(validateSvg("<svg><g></svg>").valid).toBe(false);
    expect(validateSvg("<html></html>").valid).toBe(false);
    expect(
      validateSvg(
        '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="10" viewBox="0 0 10 10"/>',
      ).valid,
    ).toBe(false);
    expect(
      validateSvg(
        '<!DOCTYPE svg [<!ENTITY x "y">]><svg xmlns="http://www.w3.org/2000/svg" width="1" height="1" viewBox="0 0 1 1"/>',
      ).valid,
    ).toBe(false);
    expect(validateSvg("").valid).toBe(false);
  });
  it("remote, malformed or non-image avatar data falls back to initials", async () => {
    expect(resolveImage("https://avatars.githubusercontent.com/u/1")).toBeNull();
    expect(resolveImage("javascript:alert(1)")).toBeNull();
    expect(resolveImage("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull();
    expect(resolveImage("data:image/png;base64,not base64!")).toBeNull();
    const r = await renderToSvg("profile-hero", { avatarUrl: "not a url" }, profile, theme);
    expect(r.validation.issues.some((i) => i.field === "avatarUrl")).toBe(true);
    expect(r.svg).not.toContain("<image");
  });
  it("invalid formats are reported and replaced, not rendered", async () => {
    const r = await renderToSvg(
      "profile-hero",
      { accent: "red; fill:url(x)", background: "nope" },
      profile,
      theme,
    );
    expectValidSvg(r.svg);
    expect(r.validation.valid).toBe(false);
    expect(r.validation.issues.map((i) => i.field).sort()).toEqual(["accent", "background"]);
  });
});

describe("cache", () => {
  it("reuses results and invalidates on config, theme and profile changes", async () => {
    clearSvgCache();
    const a = await renderToSvg("skill-matrix", {}, profile, theme);
    expect(await renderToSvg("skill-matrix", {}, profile, theme)).toBe(a);
    expect(svgCacheSize()).toBe(1);
    expect(
      (await renderToSvg("skill-matrix", { columns: 2 }, profile, theme)).metadata.hash,
    ).not.toBe(a.metadata.hash);
    expect(
      (await renderToSvg("skill-matrix", {}, profile, getTheme("nord"))).metadata.hash,
    ).not.toBe(a.metadata.hash);
    expect(
      (await renderToSvg("skill-matrix", {}, { ...profile, skills: ["Go"] }, theme)).metadata.hash,
    ).not.toBe(a.metadata.hash);
  });
});

describe("export integration", () => {
  const blocks: PlaygroundBlock[] = [
    { id: "1", slug: "profile-hero", themeId: "dracula", config: {} },
    { id: "2", slug: "terminal-intro", themeId: "nord", config: {} },
  ];
  it("exports the same SVG the engine renders, in composition order", async () => {
    const out = await buildExport(blocks, profile);
    const direct = await renderToSvg("profile-hero", {}, profile, getTheme("dracula"));
    expect(out.assets[0]!.svg).toBe(direct.svg);
    expect(out.assets.map((a) => a.path)).toEqual([
      "assets/devblocks/profile-hero.svg",
      "assets/devblocks/terminal-intro.svg",
    ]);
    expect(out.readme.indexOf("profile-hero.svg")).toBeLessThan(
      out.readme.indexOf("terminal-intro.svg"),
    );
    for (const a of out.assets) expectValidSvg(a.svg);
  });
  it("export follows the current configuration", async () => {
    const a = await buildExport(blocks, profile);
    const b = await buildExport(
      [{ ...blocks[0]!, config: { background: "bar" } }, blocks[1]!],
      profile,
    );
    expect(b.assets[0]!.svg).not.toBe(a.assets[0]!.svg);
  });
  it("ZIP contains exactly the README, JSON, React file and referenced SVGs", async () => {
    const out = await buildExport(blocks, profile);
    const files = unzipSync(zipBundle(out));
    expect(Object.keys(files).sort()).toEqual(
      [
        "DeveloperProfile.tsx",
        "README.md",
        "assets/devblocks/profile-hero.svg",
        "assets/devblocks/terminal-intro.svg",
        "devblocks.json",
      ].sort(),
    );
    for (const a of out.assets) expect(out.readme).toContain(`](./${a.path})`);
    expect(strFromU8(files["assets/devblocks/profile-hero.svg"]!)).toBe(out.assets[0]!.svg);
  });
  it("React usage output does not depend on the SVG engine", () => {
    const c = registry[0]!;
    const code = renderReact(c, resolveConfig(c, {}, profile), theme);
    expect(code).not.toContain("<svg");
    expect(code).toContain("@devblocks/react");
  });
});
