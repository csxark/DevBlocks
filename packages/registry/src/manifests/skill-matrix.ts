import type { ComponentManifest } from "@devblocks/core";
import { TEMPLATE_RENDERERS } from "../spec.ts";

export const skillMatrix: ComponentManifest = {
  meta: {
    id: "devblocks/skill-matrix",
    slug: "skill-matrix",
    name: "Skill Matrix",
    category: "Skills",
    description: "Your technologies as a grid or pills, with optional icons.",
    tags: ["skills", "technologies", "grid"],
    targets: ["github", "svg", "react"],
    version: "0.2.0",
    license: "MIT",
    author: "devblocks",
    dependencies: [],
    addedAt: "2026-09-08",
    popularity: 91,
  },
  preview: { width: 520, alt: "Grid of technology skills" },
  properties: [
    {
      key: "skills",
      label: "Technologies",
      type: "list",
      description: "One per line.",
      bind: { label: "Skills", field: "skills" },
    },
    { key: "showIcons", label: "Show icons", type: "boolean" },
    {
      key: "layout",
      label: "Layout",
      type: "select",
      options: [
        { label: "Grid", value: "grid" },
        { label: "Pills", value: "pills" },
      ],
    },
    { key: "columns", label: "Columns", type: "number", min: 2, max: 6, step: 1 },
    { key: "spacing", label: "Spacing", type: "number", min: 4, max: 20, step: 2 },
  ],
  defaults: { showIcons: true, layout: "grid", columns: 3, spacing: 8 },
  themes: "all",
  examples: [{ title: "Pills", props: { layout: "pills" } }],
  docs: {
    usage: "Lists the skills from your profile.",
    notes: ["Shows a hint when no skills are set."],
  },
  renderer: TEMPLATE_RENDERERS,
  summary: { title: "Skills" },
};
