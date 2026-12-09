// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { registry } from "@devblocks/registry";
import { getTheme } from "@devblocks/core";
import { renderToSvg } from "@devblocks/renderer-svg";
import type { DeveloperProfile } from "@devblocks/core";
import { useNodeFonts } from "../src/node";

/**
 * Visual baselines: the exact SVG markup for representative cases, stored as reviewable .svg files in
 * __visual__/. Fonts are the bundled files, text is drawn as paths, so output is byte-stable across machines.
 * Update intentionally with `npx vitest run -u packages/renderer-svg/test/visual.test.ts`.
 */
beforeAll(() => useNodeFonts());

const profile: DeveloperProfile = {
  displayName: "Ada Lovelace",
  username: "ada",
  githubUrl: "https://github.com/ada",
  avatarUrl: "",
  tagline: "Analytical engines",
  bio: "",
  links: [],
  skills: ["TypeScript", "Rust", "Go"],
  projects: [
    {
      name: "engine",
      description: "Difference engine",
      url: "https://github.com/ada/engine",
      tags: ["Rust"],
    },
  ],
  experience: [],
  contributions: [],
};
const empty: DeveloperProfile = {
  ...profile,
  displayName: "",
  username: "",
  tagline: "",
  skills: [],
  projects: [],
};
const LONG =
  "An unusually long line of text that keeps going to test wrapping and clipping ".repeat(4);

const cases: [string, string, Record<string, string>, DeveloperProfile, string][] = [
  ...registry.map(
    (c) =>
      [`${c.meta.slug}.github-dark`, c.meta.slug, {}, profile, "github-dark"] as [
        string,
        string,
        Record<string, string>,
        DeveloperProfile,
        string,
      ],
  ),
  ["profile-hero.github-light", "profile-hero", {}, profile, "github-light"],
  ["skill-matrix.dracula", "skill-matrix", {}, profile, "dracula"],
  ["profile-hero.long-text", "profile-hero", { tagline: LONG }, profile, "github-dark"],
  ["project-showcase.long-text", "project-showcase", { description: LONG }, profile, "nord"],
  ["profile-hero.empty", "profile-hero", {}, empty, "github-dark"],
  ["skill-matrix.empty", "skill-matrix", {}, empty, "github-light"],
];

describe("visual baselines", () => {
  it.each(cases)("%s", async (name, id, config, p, theme) => {
    const r = await renderToSvg(id, config, p, getTheme(theme));
    await expect(r.svg).toMatchFileSnapshot(`./__visual__/${name}.svg`);
  });
});
