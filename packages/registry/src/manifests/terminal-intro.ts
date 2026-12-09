import type { ComponentManifest } from "@devblocks/core";
import { TEMPLATE_RENDERERS } from "../spec.ts";

export const terminalIntro: ComponentManifest = {
  meta: {
    id: "devblocks/terminal-intro",
    slug: "terminal-intro",
    name: "Terminal Introduction",
    category: "Animations",
    description: "Introduce yourself as a terminal session with a blinking cursor.",
    tags: ["terminal", "cli", "intro", "animated"],
    targets: ["github", "svg", "react"],
    version: "0.2.0",
    license: "MIT",
    author: "devblocks",
    dependencies: [],
    addedAt: "2026-09-20",
    popularity: 93,
  },
  preview: { width: 520, alt: "Terminal window introducing the developer" },
  properties: [
    {
      key: "user",
      label: "Prompt user",
      type: "text",
      bind: { label: "GitHub username", field: "username" },
    },
    { key: "prompt", label: "Prompt symbol", type: "text" },
    { key: "windowTitle", label: "Window title", type: "text" },
    {
      key: "lines",
      label: "Lines",
      type: "list",
      description: "Start a line with “$ ” to render it as a command.",
      bind: { label: "Name, tagline, skills and projects", field: "terminal.lines" },
    },
    { key: "showCursor", label: "Blinking cursor", type: "boolean" },
  ],
  defaults: { prompt: "$", windowTitle: "zsh — 80×24", showCursor: true },
  themes: "all",
  examples: [{ title: "No cursor", props: { showCursor: false } }],
  docs: {
    usage: "Lines are generated from your profile until you edit them.",
    notes: ["The cursor animation only plays in React; the SVG export is static."],
  },
  renderer: TEMPLATE_RENDERERS,
  summary: { title: "{windowTitle}" },
};
