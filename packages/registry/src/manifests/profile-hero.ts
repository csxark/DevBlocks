import type { ComponentManifest } from "@devblocks/core";
import { TEMPLATE_RENDERERS } from "../spec.ts";

export const profileHero: ComponentManifest = {
  meta: {
    id: "devblocks/profile-hero",
    slug: "profile-hero",
    name: "Profile Hero",
    category: "Profile",
    description: "A focused introduction block with avatar, handle and tagline.",
    tags: ["header", "avatar", "intro"],
    targets: ["github", "svg", "react"],
    version: "0.2.0",
    license: "MIT",
    author: "devblocks",
    dependencies: [],
    addedAt: "2026-09-02",
    popularity: 98,
  },
  preview: { width: 520, alt: "Profile introduction with name, handle and tagline" },
  properties: [
    {
      key: "name",
      label: "Display name",
      type: "text",
      required: true,
      bind: { label: "Display name", field: "displayName" },
    },
    {
      key: "tagline",
      label: "Tagline",
      type: "textarea",
      bind: { label: "Tagline", field: "tagline" },
    },
    {
      key: "username",
      label: "Username",
      type: "text",
      required: true,
      bind: { label: "GitHub username", field: "username" },
    },
    { key: "bio", label: "Bio", type: "textarea", bind: { label: "Bio", field: "bio" } },
    {
      key: "links",
      label: "Links",
      type: "list",
      description: "One URL per line.",
      bind: { label: "Links", field: "links.url" },
    },
    {
      key: "avatarUrl",
      label: "Avatar URL",
      type: "url",
      description: "Leave empty to show initials.",
      bind: { label: "Avatar URL", field: "avatarUrl" },
    },
    {
      key: "background",
      label: "Background",
      type: "select",
      options: [
        { label: "Solid", value: "solid" },
        { label: "Grid", value: "grid" },
        { label: "Accent bar", value: "bar" },
      ],
    },
    {
      key: "accent",
      label: "Accent color",
      type: "color",
      description: "Empty uses the theme accent.",
    },
  ],
  defaults: { background: "grid", accent: "" },
  themes: "all",
  examples: [
    { title: "Accent bar", props: { background: "bar" } },
    { title: "Solid", props: { background: "solid" } },
  ],
  docs: {
    usage:
      "Place first in a README to introduce yourself. Name, handle, tagline and avatar follow your profile.",
    notes: ["The avatar falls back to initials when no URL is set."],
  },
  renderer: TEMPLATE_RENDERERS,
  summary: { title: "{name|Your name}", subtitle: "[@{username}]" },
};
