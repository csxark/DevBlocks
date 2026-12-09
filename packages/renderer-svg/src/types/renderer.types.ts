import type { ReactElement } from "react";
import type { ComponentConfiguration, DeveloperProfile, ValidationIssue } from "@devblocks/core";
import type { FontCoverage } from "../engine/font-manager.ts";
import type { SvgTheme } from "../engine/theme-adapter.ts";

/** Input every SVG component receives. `config` is resolved and sanitised. */
export interface SvgRenderInput {
  config: ComponentConfiguration;
  theme: SvgTheme;
  profile?: DeveloperProfile;
}

/**
 * A trusted, registered SVG renderer for one registry component. It returns static Satori-compatible
 * JSX: flexbox only, inline styles, no hooks, no browser APIs. Metadata stays in the RegistryComponent.
 */
export interface SvgComponentRenderer {
  /** RegistryComponent.meta.id this renderer draws. */
  componentId: string;
  /** Bump when the visual output changes; part of the cache key. */
  version: string;
  width: (config: ComponentConfiguration) => number;
  /** Optional per-component theme accent override (e.g. a color property). */
  accent?: (config: ComponentConfiguration) => string | undefined;
  render: (input: SvgRenderInput) => ReactElement;
}

export interface SvgRenderResult {
  svg: string;
  componentId: string;
  width: number;
  height: number;
  viewBox: string;
  theme: string;
  metadata: {
    engine: "satori";
    rendererVersion: string;
    componentVersion: string;
    hash: string;
    alt: string;
  };
  /** Font packs used, emoji drawn by the provider, and characters no pack could draw (left out of the SVG). */
  fonts: FontCoverage;
  validation: { valid: boolean; svgErrors: string[]; issues: ValidationIssue[] };
}
