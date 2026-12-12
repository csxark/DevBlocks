import { describe, expect, it } from "vitest";
import { getComponent, mockStats } from "@devblocks/registry";
import { defaultProfile } from "@/profile/defaults";
import { resolveConfig } from "@devblocks/core";
import { parseProfileJson, serializeProfile } from "@devblocks/core";

const hero = getComponent("profile-hero")!;
const showcase = getComponent("project-showcase")!;
const stats = getComponent("developer-stats")!;

describe("centralized profile", () => {
  it("starts empty with no hardcoded personal identity", () => {
    expect(defaultProfile.displayName).toBe("");
    expect(defaultProfile.username).toBe("");
    expect(defaultProfile.githubUrl).toBe("");
    expect(defaultProfile.links).toEqual([]);
    expect(defaultProfile.projects).toEqual([]);
    expect(defaultProfile.contributions).toEqual([]);
  });
  it("profile changes propagate to bound properties", () => {
    const p = {
      ...defaultProfile,
      displayName: "New Name",
      projects: [{ name: "repo", description: "d", url: "https://example.com", tags: ["ts"] }],
    };
    expect(resolveConfig(hero, hero.defaults, p)["name"]).toBe("New Name");
    expect(resolveConfig(showcase, showcase.defaults, p)["title"]).toBe("repo");
  });
  it("resolves source-aware GitHub metrics and preserves real zero values", () => {
    const p = {
      ...defaultProfile,
      githubStats: {
        source: "github" as const,
        fetchedAt: "2026-11-28T00:00:00.000Z",
        status: "fresh" as const,
        publicRepositories: 0,
        followers: 12,
        following: 3,
        publicGists: 0,
      },
    };
    const config = resolveConfig(stats, stats.defaults, p);
    expect(config["publicRepositories"]).toBe("0");
    expect(config["followers"]).toBe("12");
    expect(config["dataStatus"]).toBe("fresh");
    expect(mockStats(config)).toEqual([
      { label: "Public repositories", value: "0", source: "fresh" },
      { label: "Followers", value: "12", source: "fresh" },
      { label: "Following", value: "3", source: "fresh" },
      { label: "Public gists", value: "0", source: "fresh" },
    ]);
    const roundTrip = parseProfileJson(serializeProfile(p));
    expect(roundTrip.ok && roundTrip.profile.githubStats?.publicRepositories).toBe(0);
  });
  it("resolves imported project metadata without confusing missing stars with zero", () => {
    const imported = {
      ...defaultProfile,
      projects: [
        {
          name: "hello",
          description: "",
          url: "https://github.com/octocat/hello",
          tags: ["TypeScript"],
          stars: 0,
          forks: 2,
          source: "github" as const,
          updatedAt: "2026-11-28T00:00:00.000Z",
        },
      ],
    };
    const resolved = resolveConfig(showcase, showcase.defaults, imported);
    expect(resolved["stars"]).toBe(0);
    expect(resolved["starsAvailable"]).toBe(true);
    expect(resolved["forks"]).toBe(2);
    const empty = resolveConfig(showcase, showcase.defaults, defaultProfile);
    expect(empty["starsAvailable"]).toBe(false);
  });
  it("a block override wins over the profile", () => {
    expect(resolveConfig(hero, { ...hero.defaults, name: "Custom" }, defaultProfile)["name"]).toBe(
      "Custom",
    );
  });
  it("round-trips through JSON export and import", () => {
    const r = parseProfileJson(serializeProfile({ ...defaultProfile, skills: ["Go"] }));
    expect(r.ok && r.profile.skills).toEqual(["Go"]);
  });
  it("preserves typed provenance for explicitly imported fields", () => {
    const fetchedAt = "2026-11-28T00:00:00.000Z";
    const r = parseProfileJson(
      serializeProfile({
        ...defaultProfile,
        displayName: "Octocat",
        githubFieldSources: { displayName: { source: "github", fetchedAt, status: "fresh" } },
      }),
    );
    expect(r.ok && r.profile.githubFieldSources?.displayName).toEqual({
      source: "github",
      fetchedAt,
      status: "fresh",
    });
  });
  it("rejects invalid JSON and wrong types with a message", () => {
    expect(parseProfileJson("{nope").ok).toBe(false);
    const r = parseProfileJson(JSON.stringify({ skills: "Go" }));
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain("skills");
  });
  it("fills fields missing from a partial file with defaults", () => {
    const fallback = { ...defaultProfile, username: "octocat" };
    const r = parseProfileJson(JSON.stringify({ tagline: "hi" }), fallback);
    expect(r.ok && r.profile.username).toBe("octocat");
  });
});
