import type { CSSProperties, ReactNode } from "react";
import type { ThemeDefinition } from "@devblocks/core";

/** Font stacks: the optional stylesheet or your app can set --db-font-sans / --db-font-mono. */
export const FONT_SANS =
  "var(--db-font-sans, var(--font-sans, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif))";
export const FONT_MONO =
  "var(--db-font-mono, var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace))";

/** Theme tokens as CSS custom properties, so stylesheets can restyle a block without touching props. */
export function themeVars(theme: ThemeDefinition): Record<string, string> {
  const t = theme.tokens;
  return {
    "--db-bg": t.background,
    "--db-surface": t.surface,
    "--db-border": t.border,
    "--db-fg": t.foreground,
    "--db-muted": t.muted,
    "--db-accent": t.accent,
    "--db-accent-alt": t.accentAlt,
    "--db-radius": `${theme.borders.radius}px`,
  };
}

export interface FrameProps {
  theme: ThemeDefinition;
  children: ReactNode;
  style?: CSSProperties;
}

export function Frame({ theme, children, style }: FrameProps) {
  const t = theme.tokens;
  return (
    <div
      className="db-frame"
      style={{
        background: t.background,
        color: t.foreground,
        border: `1px solid ${t.border}`,
        borderRadius: 12,
        fontFamily: FONT_SANS,
        width: "100%",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Chip({ theme, children }: { theme: ThemeDefinition; children: ReactNode }) {
  const t = theme.tokens;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 10px",
        borderRadius: 999,
        border: `1px solid ${t.border}`,
        background: t.surface,
        fontSize: 12,
        color: t.foreground,
      }}
    >
      {children}
    </span>
  );
}
