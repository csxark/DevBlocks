import { describe, expect, it } from "vitest";
import { getComponent } from "@devblocks/registry";
import { defaultProfile } from "@/profile/defaults";
import { resolveConfig } from "@devblocks/core";
import { parseProfileJson, serializeProfile } from "@devblocks/core";

const hero = getComponent("profile-hero")!;
const showcase = getComponent("project-showcase")!;

describe("centralized profile", () => {
  it("starts with the owner's identity and no invented details", () => {
    expect(defaultProfile.displayName).toBe("Ark Tandon");
    expect(defaultProfile.username).toBe("csxark");
    expect(defaultProfile.githubUrl).toBe("https://github.com/csxark");
    expect(defaultProfile.projects).toEqual([]);
    expect(defaultProfile.contributions).toEqual([]);
  });
  it("profile changes propagate to bound properties", () => {
    const p = { ...defaultProfile, displayName: "New Name", projects: [{ name: "repo", description: "d", url: "https://example.com", tags: ["ts"] }] };
    expect(resolveConfig(hero, hero.defaults, p)["name"]).toBe("New Name");
    expect(resolveConfig(showcase, showcase.defaults, p)["title"]).toBe("repo");
  });
  it("a block override wins over the profile", () => {
    expect(resolveConfig(hero, { ...hero.defaults, name: "Custom" }, defaultProfile)["name"]).toBe("Custom");
  });
  it("round-trips through JSON export and import", () => {
    const r = parseProfileJson(serializeProfile({ ...defaultProfile, skills: ["Go"] }));
    expect(r.ok && r.profile.skills).toEqual(["Go"]);
  });
  it("rejects invalid JSON and wrong types with a message", () => {
    expect(parseProfileJson("{nope").ok).toBe(false);
    const r = parseProfileJson(JSON.stringify({ skills: "Go" }));
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain("skills");
  });
  it("fills fields missing from a partial file with defaults", () => {
    const r = parseProfileJson(JSON.stringify({ tagline: "hi" }), defaultProfile);
    expect(r.ok && r.profile.username).toBe("csxark");
  });
});
