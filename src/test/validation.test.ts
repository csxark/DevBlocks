import { describe, expect, it } from "vitest";
import { getComponent } from "@devblocks/registry";
import { isValidUrl, validateComponent, validateConfig, validateValue } from "@devblocks/core";
import { defaultProfile } from "@/profile/defaults";
import { resolveConfig } from "@devblocks/core";
import { themes } from "@devblocks/core";

const hero = getComponent("profile-hero")!;

describe("property validation", () => {
  it("flags missing required values", () => {
    const prop = hero.properties.find((p) => p.key === "name")!;
    expect(validateValue(prop, "")?.message).toBe("Display name is required.");
  });
  it("flags invalid URLs and accepts valid ones", () => {
    const prop = hero.properties.find((p) => p.key === "avatarUrl")!;
    expect(validateValue(prop, "not a url")?.severity).toBe("error");
    expect(validateValue(prop, "https://github.com/octocat.png")).toBeNull();
    expect(isValidUrl("javascript:alert(1)")).toBe(false);
  });
  it("flags wrong property types and unknown select options", () => {
    const bg = hero.properties.find((p) => p.key === "background")!;
    expect(validateValue(bg, 3)?.message).toContain("must be a select");
    expect(validateValue(bg, "stripes")?.message).toContain("unknown option");
  });
  it("configured profile defaults validate cleanly and blank required fields report errors", () => {
    const sample = { ...defaultProfile, displayName: "Ada Lovelace", username: "ada" };
    expect(validateConfig(hero, resolveConfig(hero, hero.defaults, sample))).toEqual([]);
    expect(
      validateConfig(hero, resolveConfig(hero, hero.defaults, defaultProfile)).length,
    ).toBeGreaterThan(0);
  });
  it("component validator catches broken metadata", () => {
    const broken = {
      ...hero,
      meta: { ...hero.meta, slug: "Bad Slug", version: "1", targets: [] },
      themes: ["missing"],
    };
    const msgs = validateComponent(broken, themes)
      .map((i) => i.message)
      .join(" ");
    expect(msgs).toContain("Slug");
    expect(msgs).toContain("semver");
    expect(msgs).toContain("export target");
    expect(msgs).toContain("missing");
  });
});
