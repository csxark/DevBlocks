import type { CSSProperties, ReactNode } from "react";
import type { SvgTheme } from "../engine/theme-adapter.ts";

/** Shared Satori-safe building blocks. Every container is flex; no grid, no CSS variables. */
export function Card({
  theme,
  children,
  style,
}: {
  theme: SvgTheme;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        background: theme.background,
        color: theme.text,
        border: `${theme.borderWidth}px solid ${theme.border}`,
        borderRadius: theme.radius,
        padding: theme.padding,
        fontFamily: theme.fontSans,
        fontSize: theme.baseSize,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Chip({
  theme,
  children,
  icon,
}: {
  theme: SvgTheme;
  children: string;
  icon?: ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 10px",
        borderRadius: 999,
        border: `1px solid ${theme.border}`,
        background: theme.surface,
        fontSize: 12,
        color: theme.text,
      }}
    >
      {icon}
      {children}
    </div>
  );
}

export function SampleBadge({ theme, text = "SAMPLE DATA" }: { theme: SvgTheme; text?: string }) {
  return (
    <div
      style={{
        display: "flex",
        fontFamily: theme.fontMono,
        fontSize: 10,
        letterSpacing: 1,
        color: theme.textMuted,
        border: `1px solid ${theme.border}`,
        borderRadius: 4,
        padding: "2px 6px",
      }}
    >
      {text}
    </div>
  );
}

/** Small filled circle; bundled Latin fonts have no symbol glyphs, so markers are shapes. */
export const Dot = ({ color, size = 6 }: { color: string; size?: number }) => (
  <div
    style={{
      display: "flex",
      width: size,
      height: size,
      borderRadius: size,
      background: color,
      flexShrink: 0,
    }}
  />
);
