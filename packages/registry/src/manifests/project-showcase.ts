import type { ComponentManifest } from "@devblocks/core";
import { TEMPLATE_RENDERERS } from "../spec.ts";

export const projectShowcase: ComponentManifest = {
  meta: {
    id: "devblocks/project-showcase",
    slug: "project-showcase",
    name: "Project Showcase",
    category: "Projects",
    description: "Highlight a repository with description, stack and stars.",
    tags: ["project", "repo", "card"],
    targets: ["github", "svg", "react"],
    version: "0.2.0",
    license: "MIT",
    author: "devblocks",
    dependencies: [],
    addedAt: "2026-09-12",
    popularity: 89,
  },
  preview: { width: 480, alt: "Project card with title, description and technologies" },
  properties: [
    {
      key: "title",
      label: "Project title",
      type: "text",
      required: true,
      bind: { label: "First project name", field: "projects.0.name" },
    },
    {
      key: "description",
      label: "Description",
      type: "textarea",
      bind: { label: "First project description", field: "projects.0.description" },
    },
    {
      key: "repoUrl",
      label: "Repository URL",
      type: "url",
      bind: { label: "First project URL", field: "projects.0.url" },
    },
    {
      key: "tags",
      label: "Technology tags",
      type: "list",
      description: "One per line.",
      bind: { label: "First project tags", field: "projects.0.tags" },
    },
    {
      key: "status",
      label: "Status",
      type: "text",
      description: "Optional, e.g. “Active” or “Beta”.",
    },
    {
      key: "stars",
      label: "Star count",
      type: "number",
      min: 0,
      max: 1000000,
      step: 1,
      description:
        "Follows the first imported repository when available; otherwise you may enter a sample value.",
      bind: { label: "First project stars", field: "projects.0.stars" },
    },
    {
      key: "starsSource",
      label: "Stars source",
      type: "text",
      bind: { label: "First project source", field: "projects.0.source" },
    },
    {
      key: "starsAvailable",
      label: "Stars available",
      type: "boolean",
      bind: { label: "First project star count availability", field: "projects.0.starsAvailable" },
    },
    {
      key: "forks",
      label: "Fork count",
      type: "number",
      min: 0,
      max: 1000000,
      step: 1,
      bind: { label: "First project forks", field: "projects.0.forks" },
    },
    {
      key: "updatedAt",
      label: "Last updated",
      type: "text",
      bind: { label: "First project last update", field: "projects.0.updatedAt" },
    },
    {
      key: "dataFreshness",
      label: "GitHub data freshness",
      type: "text",
      bind: { label: "First project data freshness", field: "projects.0.dataFreshness" },
    },
    {
      key: "layout",
      label: "Layout",
      type: "select",
      options: [
        { label: "Card", value: "card" },
        { label: "Compact", value: "compact" },
      ],
    },
  ],
  defaults: { status: "", stars: 0, layout: "card" },
  themes: "all",
  examples: [{ title: "Compact", props: { layout: "compact" } }],
  docs: {
    usage:
      "Shows the first project in your profile. Override any field to feature a different one.",
    notes: ["Star counts are typed by hand and labelled as sample data."],
  },
  renderer: TEMPLATE_RENDERERS,
  summary: { title: "{title|Untitled project}[  ★ {stars:count}]" },
};
