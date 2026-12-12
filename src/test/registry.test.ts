import { describe, expect, it } from "vitest";
import { registry } from "@devblocks/registry";
import { filterComponents } from "@devblocks/registry";
import { validateComponent } from "@devblocks/core";
import { renderAll, renderMarkdown, renderReact } from "@/renderers";
import { defaultProfile } from "@/profile/defaults";
import { resolveConfig } from "@devblocks/core";
import { getTheme, themes } from "@devblocks/core";

describe("registry metadata", () => {
  it("ships all eight initial components", () => {
    expect(registry).toHaveLength(8);
  });
  it("every component passes the specification validator", () => {
    for (const c of registry) expect(validateComponent(c, themes), c.meta.slug).toEqual([]);
  });
  it("ids and slugs are unique", () => {
    expect(new Set(registry.map((c) => c.meta.id)).size).toBe(registry.length);
    expect(new Set(registry.map((c) => c.meta.slug)).size).toBe(registry.length);
  });
  it("every theme carries typography, spacing, borders and shadows", () => {
    for (const t of themes) {
      expect(t.typography.fontSans).toBeTruthy();
      expect(t.spacing.cardPadding).toBeGreaterThan(0);
      expect(t.borders.radius).toBeGreaterThanOrEqual(0);
      expect(t.shadows.card).toBeTruthy();
    }
  });
  it("no fictional identity or invented repository remains in defaults", () => {
    const text = JSON.stringify(registry.map((c) => resolveConfig(c, c.defaults, defaultProfile)));
    expect(text).not.toMatch(/ada|okafor|tidewater|ferrite|devblocks-dev/i);
  });
});

describe("registry search and filters", () => {
  it("filters by category", () => {
    const r = filterComponents(registry, { q: "", category: "Skills", sort: "name" });
    expect(r.map((c) => c.meta.slug).sort()).toEqual(["skill-matrix", "tech-stack-grid"]);
  });
  it("searches names and tags", () => {
    expect(
      filterComponents(registry, { q: "terminal", category: "all", sort: "name" }).map(
        (c) => c.meta.slug,
      ),
    ).toEqual(["terminal-intro"]);
    expect(filterComponents(registry, { q: "zzz", category: "all", sort: "name" })).toHaveLength(0);
  });
  it("sorts by name", () => {
    const names = filterComponents(registry, { q: "", category: "all", sort: "name" }).map(
      (c) => c.meta.name,
    );
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
});

describe("export adapters", () => {
  const c = registry[0]!;
  const theme = getTheme("nord");
  const sampleProfile = { ...defaultProfile, displayName: "Ada Lovelace", username: "ada" };
  const cfg = resolveConfig(c, c.defaults, sampleProfile);
  it("GitHub Markdown references a static SVG with alt text", () => {
    const md = renderMarkdown(c, cfg, theme);
    expect(md).toContain(`![Ada Lovelace — @ada](./assets/devblocks/${c.meta.slug}-nord.svg)`);
    expect(md).not.toContain("<script");
  });
  it("React output imports the component and passes theme and props", () => {
    const r = renderReact(c, cfg, theme);
    expect(r).toContain('import { ProfileHero } from "@devblocks/react";');
    expect(r).toContain('theme="nord"');
    expect(r).toContain('name="Ada Lovelace"');
  });
  it("renderAll only emits the component's declared targets", async () => {
    expect((await renderAll(c, cfg, theme)).map((o) => o.target)).toEqual(c.meta.targets);
  });
});
