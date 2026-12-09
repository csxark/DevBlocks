// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  emptyProfile,
  expandTemplate,
  parseProfile,
  readProfileField,
  resolveConfig,
  summarize,
  validateComponent,
  themes,
} from "@devblocks/core";
import { manifests, registry, validateCatalog } from "@devblocks/registry";

describe("@devblocks/core", () => {
  it("ships no personal data as the default profile", () => {
    expect(
      Object.values(emptyProfile).every((v) => v === "" || (Array.isArray(v) && v.length === 0)),
    ).toBe(true);
    const r = parseProfile({ tagline: "hi" });
    expect(r.ok && r.profile.displayName).toBe("");
  });

  it("expands summary templates, dropping groups with empty values", () => {
    expect(expandTemplate("{name|Your name}", {})).toBe("Your name");
    expect(expandTemplate("{title}[  ★ {stars:count}]", { title: "x", stars: 1500 })).toBe(
      "x  ★ 1.5k",
    );
    expect(expandTemplate("{title}[  ★ {stars:count}]", { title: "x", stars: 0 })).toBe("x");
    expect(expandTemplate("[since {since}]", { since: "" })).toBe("");
    expect(expandTemplate("[]", {})).toBe("");
    expect(expandTemplate("[{stars}]", { stars: 0 })).toBe("");
    expect(expandTemplate("[{stars}]", {})).toBe("");
    expect(expandTemplate("unclosed [{name}", { name: "ada" })).toBe("unclosed [ada");
    expect(expandTemplate("a[b[c]d", { b: "x" })).toBe("ab[cd");
    expect(expandTemplate("a[{name}[ignored]d", { name: "ada" })).toBe("aada[ignoredd");
    const longValid = Array.from({ length: 500 }, (_, i) => `{a}[ {b_${i}}]`).join(" ");
    expect(expandTemplate(longValid, { a: "ok" })).toContain("ok");
  });

  it("handles adversarial templates in bounded linear time without backtracking", () => {
    const brackets = "[".repeat(40_000);
    const escapes = "[\\".repeat(20_000);
    const braces = `{${"a".repeat(40_000)}`;
    const started = performance.now();
    expect(expandTemplate(brackets, {})).toBe(brackets);
    expect(expandTemplate(escapes, {})).toBe(escapes);
    expect(expandTemplate(braces, {})).toBe(braces);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  it("resolves bound properties from declarative profile fields", () => {
    const hero = registry.find((c) => c.meta.slug === "profile-hero")!;
    const profile = {
      ...emptyProfile,
      displayName: "Ada",
      links: [{ label: "x", url: "https://a.dev" }],
    };
    const c = resolveConfig(hero, { username: "override" }, profile);
    expect(c["name"]).toBe("Ada");
    expect(c["username"]).toBe("override");
    expect(c["links"]).toEqual(["https://a.dev"]);
    expect(summarize(hero, c).title).toBe("Ada");
    expect(readProfileField({ ...profile, projects: [] }, "projects.0.tags")).toEqual([]);
  });

  it("accepts normalized contribution calendars without requiring them in older profiles", () => {
    const oldProfile = parseProfile({ username: "ada" });
    expect(oldProfile.ok).toBe(true);
    const calendar = {
      source: "github",
      username: "ada",
      from: "2025-01-01",
      to: "2025-12-31",
      fetchedAt: "2026-01-01T00:00:00Z",
      status: "fresh",
      totalContributions: 1,
      totalCommits: 1,
      totalIssueContributions: 0,
      totalPullRequestContributions: 0,
      weeks: [
        {
          firstDay: "2025-12-28",
          days: [{ date: "2025-12-28", count: 1, level: 2, weekday: 0 }],
        },
      ],
    };
    expect(parseProfile({ username: "ada", githubContributionCalendar: calendar }).ok).toBe(true);
    expect(
      parseProfile({
        username: "ada",
        githubContributionCalendar: {
          ...calendar,
          weeks: [
            {
              ...calendar.weeks[0],
              days: [{ date: "2025-12-28", count: 1, level: 5, weekday: 0 }],
            },
          ],
        },
      }).ok,
    ).toBe(false);
    expect(
      parseProfile({
        username: "ada",
        githubContributionCalendar: { ...calendar, totalContributions: 2 },
      }).ok,
    ).toBe(false);
    expect(
      parseProfile({
        username: "ada",
        githubContributionCalendar: { ...calendar, username: "bad--login" },
      }).ok,
    ).toBe(false);
  });

  it("flags a manifest that binds to an unknown profile field", () => {
    const hero = registry.find((c) => c.meta.slug === "profile-hero")!;
    const broken = {
      ...hero,
      properties: [{ ...hero.properties[0]!, bind: { label: "x", field: "password" as never } }],
    };
    expect(
      validateComponent(broken, themes).some((i) => i.message.includes("unknown profile field")),
    ).toBe(true);
  });
});

describe("@devblocks/registry", () => {
  it("has eight manifests that validate against the core schema", () => {
    expect(registry).toHaveLength(8);
    expect(validateCatalog()).toEqual({});
  });

  it("manifests are plain data with no functions anywhere", () => {
    const hasFn = (v: unknown): boolean =>
      typeof v === "function" || (!!v && typeof v === "object" && Object.values(v).some(hasFn));
    expect(registry.some(hasFn)).toBe(false);
    expect(JSON.parse(JSON.stringify(manifests()))).toEqual(manifests());
  });
});
