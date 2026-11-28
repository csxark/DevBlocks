// @vitest-environment node
import { describe, expect, it } from "vitest";
import { emptyProfile, expandTemplate, parseProfile, readProfileField, resolveConfig, summarize, validateComponent, themes } from "@devblocks/core";
import { manifests, registry, validateCatalog } from "@devblocks/registry";

describe("@devblocks/core", () => {
  it("ships no personal data as the default profile", () => {
    expect(Object.values(emptyProfile).every((v) => v === "" || (Array.isArray(v) && v.length === 0))).toBe(true);
    const r = parseProfile({ tagline: "hi" });
    expect(r.ok && r.profile.displayName).toBe("");
  });

  it("expands summary templates, dropping groups with empty values", () => {
    expect(expandTemplate("{name|Your name}", {})).toBe("Your name");
    expect(expandTemplate("{title}[  ★ {stars:count}]", { title: "x", stars: 1500 })).toBe("x  ★ 1.5k");
    expect(expandTemplate("{title}[  ★ {stars:count}]", { title: "x", stars: 0 })).toBe("x");
    expect(expandTemplate("[since {since}]", { since: "" })).toBe("");
  });

  it("resolves bound properties from declarative profile fields", () => {
    const hero = registry.find((c) => c.meta.slug === "profile-hero")!;
    const profile = { ...emptyProfile, displayName: "Ada", links: [{ label: "x", url: "https://a.dev" }] };
    const c = resolveConfig(hero, { username: "override" }, profile);
    expect(c["name"]).toBe("Ada");
    expect(c["username"]).toBe("override");
    expect(c["links"]).toEqual(["https://a.dev"]);
    expect(summarize(hero, c).title).toBe("Ada");
    expect(readProfileField({ ...profile, projects: [] }, "projects.0.tags")).toEqual([]);
  });

  it("flags a manifest that binds to an unknown profile field", () => {
    const hero = registry.find((c) => c.meta.slug === "profile-hero")!;
    const broken = { ...hero, properties: [{ ...hero.properties[0]!, bind: { label: "x", field: "password" as never } }] };
    expect(validateComponent(broken, themes).some((i) => i.message.includes("unknown profile field"))).toBe(true);
  });
});

describe("@devblocks/registry", () => {
  it("has eight manifests that validate against the core schema", () => {
    expect(registry).toHaveLength(8);
    expect(validateCatalog()).toEqual({});
  });

  it("manifests are plain data with no functions anywhere", () => {
    const hasFn = (v: unknown): boolean => typeof v === "function" || (!!v && typeof v === "object" && Object.values(v).some(hasFn));
    expect(registry.some(hasFn)).toBe(false);
    expect(JSON.parse(JSON.stringify(manifests()))).toEqual(manifests());
  });
});
