import type { RenderProps } from "@devblocks/core";
import { bool, list, str } from "@devblocks/core";
import { Frame, FONT_MONO } from "../frame.tsx";

export function TerminalIntroBlock({ config, theme }: RenderProps) {
  const t = theme.tokens;
  const lines = list(config, "lines");
  return (
    <Frame theme={theme} style={{ overflow: "hidden" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "10px 14px",
          background: t.surface,
          borderBottom: `1px solid ${t.border}`,
        }}
      >
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
          <span key={c} style={{ width: 10, height: 10, borderRadius: 9, background: c }} />
        ))}
        <span style={{ marginLeft: 8, fontSize: 12, color: t.muted, fontFamily: FONT_MONO }}>
          {str(config, "windowTitle")}
        </span>
      </div>
      <div style={{ padding: 18, fontFamily: FONT_MONO, fontSize: 13, lineHeight: 1.8 }}>
        {lines.map((l, i) =>
          l.startsWith("$ ") ? (
            <div key={i}>
              <span style={{ color: t.accentAlt }}>{str(config, "user")}</span>
              <span style={{ color: t.muted }}> ~ </span>
              <span style={{ color: t.accent }}>{str(config, "prompt") || "$"}</span> {l.slice(2)}
            </div>
          ) : (
            <div key={i} style={{ color: t.muted }}>
              {l}
            </div>
          ),
        )}
        {bool(config, "showCursor", true) && (
          <span
            className="db-cursor"
            style={{
              display: "inline-block",
              width: 8,
              height: 16,
              background: t.accent,
              verticalAlign: "middle",
            }}
          />
        )}
      </div>
    </Frame>
  );
}
