import type { ThemeDefinition } from "@devblocks/core";
import { FONT_MONO, FONT_SANS } from "./font-manager.ts";

/** Everything an SVG component may read from a theme. Components never hard-code theme colors. */
export interface SvgTheme {
  id: string;
  dark: boolean;
  background: string;
  surface: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  accentAlt: string;
  /** Text color that reads on top of `accent`. */
  onAccent: string;
  fontSans: string;
  fontMono: string;
  baseSize: number;
  headingWeight: number;
  radius: number;
  borderWidth: number;
  padding: number;
  gap: number;
  shadow: string;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const isHex = (v: string) => HEX.test(v);

function luminance(hex: string): number {
  const h =
    hex.length === 4
      ? hex
          .slice(1)
          .split("")
          .map((c) => c + c)
          .join("")
      : hex.slice(1);
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}
/** Black or white, whichever contrasts more with `hex`. */
export const readableOn = (hex: string, dark = "#0b0b0f", light = "#ffffff") =>
  isHex(hex) && luminance(hex) > 0.4 ? dark : light;

/** Mix `hex` into `base` by `pct` (0–100). Satori has no color-mix(), so we compute it. */
export function mix(hex: string, base: string, pct: number): string {
  if (!isHex(hex) || !isHex(base)) return hex;
  const n = (h: string) =>
    h.length === 4
      ? h
          .slice(1)
          .split("")
          .map((c) => c + c)
          .join("")
      : h.slice(1);
  const a = n(hex),
    b = n(base);
  const out = [0, 2, 4].map((i) =>
    Math.round(
      parseInt(a.slice(i, i + 2), 16) * (pct / 100) +
        parseInt(b.slice(i, i + 2), 16) * (1 - pct / 100),
    ),
  );
  return `#${out.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function toSvgTheme(theme: ThemeDefinition, accentOverride?: string): SvgTheme {
  const t = theme.tokens;
  const accent = accentOverride && isHex(accentOverride) ? accentOverride : t.accent;
  return {
    id: theme.id,
    dark: theme.dark,
    background: t.background,
    surface: t.surface,
    border: t.border,
    text: t.foreground,
    textMuted: t.muted,
    accent,
    accentAlt: t.accentAlt,
    onAccent: readableOn(accent, t.background === "#ffffff" ? "#1f2328" : "#0b0b0f"),
    fontSans: FONT_SANS,
    fontMono: FONT_MONO,
    baseSize: theme.typography.baseSize,
    headingWeight: theme.typography.headingWeight >= 600 ? 700 : 400,
    radius: theme.borders.radius,
    borderWidth: theme.borders.width,
    padding: theme.spacing.cardPadding,
    gap: theme.spacing.gap,
    shadow: theme.shadows.card,
  };
}
