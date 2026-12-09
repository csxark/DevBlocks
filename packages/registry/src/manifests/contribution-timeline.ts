import type { ComponentManifest } from "@devblocks/core";
import { TEMPLATE_RENDERERS } from "../spec.ts";

export const contributionTimeline: ComponentManifest = {
  meta: {
    id: "devblocks/contribution-timeline",
    slug: "contribution-timeline",
    name: "Contribution Timeline",
    category: "Contributions",
    description:
      "A contribution heatmap using a confirmed GitHub calendar snapshot, with a clearly labelled sample fallback.",
    tags: ["heatmap", "activity", "graph"],
    targets: ["github", "svg", "react"],
    version: "0.2.0",
    license: "MIT",
    author: "devblocks",
    dependencies: [],
    addedAt: "2026-09-15",
    popularity: 87,
  },
  preview: { width: 520, alt: "Contribution heatmap with a sample pattern" },
  properties: [
    {
      key: "username",
      label: "Username",
      type: "text",
      required: true,
      bind: { label: "GitHub username", field: "username" },
    },
    { key: "weeks", label: "Weeks shown", type: "number", min: 8, max: 52, step: 1 },
    { key: "showLabels", label: "Show time labels", type: "boolean" },
    { key: "showLegend", label: "Show legend", type: "boolean" },
  ],
  defaults: { weeks: 30, showLabels: true, showLegend: true },
  themes: "all",
  examples: [{ title: "Full year", props: { weeks: 52 } }],
  docs: {
    usage:
      "Uses an imported GitHub contribution-calendar snapshot when available for the selected username; otherwise shows a labelled sample pattern.",
    notes: ["The REST events endpoint is not used as a contribution calendar."],
  },
  renderer: TEMPLATE_RENDERERS,
  summary: {
    title: "{username} · contributions",
    subtitle: "Last {weeks|26} weeks · sample pattern, not live data",
  },
};
