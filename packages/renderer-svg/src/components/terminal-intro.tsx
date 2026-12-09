import { bool, list, str } from "@devblocks/core";
import type { SvgComponentRenderer } from "../types/renderer.types.ts";

/** Window-control dots are part of the terminal design, not theme colors. */
const DOTS = ["#ff5f57", "#febc2e", "#28c840"];

export const terminalIntroSvg: SvgComponentRenderer = {
  componentId: "devblocks/terminal-intro",
  version: "1.0.0",
  width: () => 520,
  render: ({ config, theme: t }) => {
    const lines = list(config, "lines");
    const user = str(config, "user").trim() || "dev";
    const prompt = str(config, "prompt", "$").trim() || "$";
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          background: t.background,
          color: t.text,
          border: `${t.borderWidth}px solid ${t.border}`,
          borderRadius: t.radius,
          overflow: "hidden",
          fontFamily: t.fontMono,
        }}
      >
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
          {DOTS.map((c) => (
            <div
              key={c}
              style={{ display: "flex", width: 10, height: 10, borderRadius: 9, background: c }}
            />
          ))}
          <div
            style={{
              display: "flex",
              marginLeft: 8,
              fontSize: 12,
              color: t.textMuted,
              lineClamp: 1,
            }}
          >
            {str(config, "windowTitle")}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            padding: 18,
            fontSize: 13,
            lineHeight: 1.7,
          }}
        >
          {lines.length === 0 && (
            <div style={{ display: "flex", color: t.textMuted }}>
              Add lines to start the session.
            </div>
          )}
          {lines.map((l, i) =>
            l.startsWith("$ ") ? (
              <div key={i} style={{ display: "flex", flexWrap: "wrap" }}>
                <span style={{ color: t.accentAlt }}>{user}</span>
                <span style={{ color: t.textMuted, marginLeft: 6, marginRight: 6 }}>~</span>
                <span style={{ color: t.accent, marginRight: 8 }}>{prompt}</span>
                <span>{l.slice(2)}</span>
              </div>
            ) : (
              <div key={i} style={{ display: "flex", color: t.textMuted }}>
                {l}
              </div>
            ),
          )}
          {bool(config, "showCursor", true) && (
            <div
              style={{ display: "flex", width: 8, height: 16, marginTop: 4, background: t.accent }}
            />
          )}
        </div>
      </div>
    );
  },
};
