import type { ComponentManifest } from "@devblocks/core";
import { TEMPLATE_RENDERERS } from "../spec.ts";

export const maintainerCard: ComponentManifest = {
  meta: {
    id: "devblocks/maintainer-card",
    slug: "maintainer-card",
    name: "Open-Source Maintainer Card",
    category: "Community",
    description: "Show the open-source work you contribute to, with an optional sponsor link.",
    tags: ["open source", "maintainer", "sponsor"],
    targets: ["github", "svg", "react"],
    version: "0.2.0",
    license: "MIT",
    author: "devblocks",
    dependencies: [],
    addedAt: "2026-09-24",
    popularity: 84,
  },
  preview: { width: 480, alt: "Card listing open-source contributions" },
  properties: [
    {
      key: "name",
      label: "Name",
      type: "text",
      required: true,
      bind: { label: "Display name", field: "displayName" },
    },
    { key: "since", label: "Contributing since", type: "text", description: "Optional year." },
    {
      key: "projects",
      label: "Projects",
      type: "list",
      description: "One per line.",
      bind: { label: "Open-source contributions", field: "contributions.summary" },
    },
    { key: "sponsorsUrl", label: "Sponsors URL", type: "url" },
    { key: "role", label: "Role label", type: "text", description: "Shown in the badge." },
    { key: "showBadge", label: "Show badge", type: "boolean" },
  ],
  defaults: { role: "Maintainer", since: "", sponsorsUrl: "", showBadge: true },
  themes: "all",
  examples: [{ title: "No badge", props: { showBadge: false } }],
  docs: {
    usage: "Lists the open-source contributions from your profile.",
    notes: ["The sponsor line only appears when a URL is set."],
  },
  renderer: TEMPLATE_RENDERERS,
  summary: { title: "{name|Your name}", subtitle: "[Contributing to open source since {since}]" },
};
