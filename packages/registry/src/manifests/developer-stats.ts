import type { ComponentConfiguration, ComponentManifest } from "@devblocks/core";
import { bool, formatCount, hash, str } from "@devblocks/core";
import { TEMPLATE_RENDERERS } from "../spec.ts";

const STATS = [
  { key: "showStars", label: "Total stars", mod: 4800, base: 120 },
  { key: "showCommits", label: "Commits (year)", mod: 2400, base: 300 },
  { key: "showPRs", label: "Pull requests", mod: 600, base: 20 },
  { key: "showIssues", label: "Issues", mod: 300, base: 10 },
  { key: "showContrib", label: "Contributed to", mod: 80, base: 4 },
] as const;

/** Mock statistics derived deterministically from the username. */
export function mockStats(c: ComponentConfiguration) {
  const status = str(c, "dataStatus");
  if (status === "fresh" || status === "stale") {
    const metrics = [
      ["publicRepositories", "Public repositories"],
      ["followers", "Followers"],
      ["following", "Following"],
      ["publicGists", "Public gists"],
    ] as const;
    return metrics
      .filter(([key]) => bool(c, `show_${key}`, true) && /^\d+$/.test(str(c, key)))
      .map(([key, label]) => ({ label, value: formatCount(Number(str(c, key))), source: status }));
  }
  const u = str(c, "username", "dev");
  return STATS.filter((s) => bool(c, s.key, true)).map((s) => ({
    label: s.label,
    value: formatCount(s.base + (hash(u + s.key) % s.mod)),
    source: "sample" as const,
  }));
}

export const developerStats: ComponentManifest = {
  meta: {
    id: "devblocks/developer-stats",
    slug: "developer-stats",
    name: "Developer Stats Card",
    category: "Statistics",
    description:
      "A compact card of GitHub profile metrics. Shows sample numbers until verified public data is imported.",
    tags: ["stats", "github", "metrics"],
    targets: ["github", "svg", "react"],
    version: "0.2.0",
    license: "MIT",
    author: "devblocks",
    dependencies: [],
    addedAt: "2026-09-05",
    popularity: 95,
  },
  preview: { width: 440, alt: "GitHub statistics card with sample numbers" },
  properties: [
    {
      key: "username",
      label: "Username",
      type: "text",
      required: true,
      bind: { label: "GitHub username", field: "username" },
    },
    {
      key: "dataStatus",
      label: "GitHub data status",
      type: "text",
      bind: { label: "GitHub data status", field: "githubStats.status" },
    },
    {
      key: "publicRepositories",
      label: "Public repositories",
      type: "text",
      bind: { label: "GitHub public repositories", field: "githubStats.publicRepositories" },
    },
    {
      key: "followers",
      label: "Followers",
      type: "text",
      bind: { label: "GitHub followers", field: "githubStats.followers" },
    },
    {
      key: "following",
      label: "Following",
      type: "text",
      bind: { label: "GitHub following", field: "githubStats.following" },
    },
    {
      key: "publicGists",
      label: "Public gists",
      type: "text",
      bind: { label: "GitHub public gists", field: "githubStats.publicGists" },
    },
    { key: "showStars", label: "Show stars", type: "boolean" },
    { key: "showCommits", label: "Show commits", type: "boolean" },
    { key: "showPRs", label: "Show pull requests", type: "boolean" },
    { key: "showIssues", label: "Show issues", type: "boolean" },
    { key: "showContrib", label: "Show contributed to", type: "boolean" },
    {
      key: "layout",
      label: "Layout",
      type: "select",
      options: [
        { label: "List", value: "list" },
        { label: "Grid", value: "grid" },
      ],
    },
    { key: "width", label: "Card width", type: "number", min: 300, max: 600, step: 10 },
  ],
  defaults: {
    showStars: true,
    showCommits: true,
    showPRs: true,
    showIssues: false,
    showContrib: true,
    layout: "list",
    width: 440,
  },
  themes: "all",
  examples: [{ title: "Minimal", props: { showIssues: false, showContrib: false, width: 360 } }],
  docs: {
    usage: "Numbers are sample data generated from the username. They are not fetched from GitHub.",
    notes: ["Every output carries a “sample data” label."],
  },
  renderer: TEMPLATE_RENDERERS,
  summary: { title: "{username}'s GitHub stats", subtitle: "Sample data · not live" },
};
