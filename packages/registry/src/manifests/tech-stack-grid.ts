import type { ComponentManifest } from "@devblocks/core";
import { TEMPLATE_RENDERERS } from "../spec.ts";

export const techStackGrid: ComponentManifest = {
  meta: {
    id: "devblocks/tech-stack-grid",
    slug: "tech-stack-grid",
    name: "Technology Stack Grid",
    category: "Skills",
    description: "Group your tools into frontend, backend and tooling.",
    tags: ["stack", "tools", "grid"],
    targets: ["github", "svg", "react"],
    version: "0.2.0",
    license: "MIT",
    author: "devblocks",
    dependencies: [],
    addedAt: "2026-09-28",
    popularity: 86,
  },
  preview: { width: 520, alt: "Technology stack grouped by area" },
  properties: [
    {
      key: "frontend",
      label: "Frontend",
      type: "list",
      description: "One per line. Starts with your profile skills.",
      bind: { label: "Skills", field: "skills" },
    },
    { key: "backend", label: "Backend", type: "list", description: "One per line." },
    { key: "tooling", label: "Tooling", type: "list", description: "One per line." },
    { key: "showHeadings", label: "Show headings", type: "boolean" },
  ],
  defaults: { backend: [], tooling: [], showHeadings: true },
  themes: "all",
  examples: [{ title: "Without headings", props: { showHeadings: false } }],
  docs: { usage: "Sort your profile skills into groups. Empty groups are hidden.", notes: [] },
  renderer: TEMPLATE_RENDERERS,
  summary: { title: "Tech stack" },
};
