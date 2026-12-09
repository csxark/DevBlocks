import { bool, list, str } from "@devblocks/core";
import type { SvgComponentRenderer } from "../types/renderer.types.ts";
import { Card } from "./primitives.tsx";

export const maintainerCardSvg: SvgComponentRenderer = {
  componentId: "devblocks/maintainer-card",
  version: "1.0.0",
  width: () => 480,
  render: ({ config, theme: t }) => {
    const projects = list(config, "projects");
    const since = str(config, "since").trim();
    return (
      <Card theme={t}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", fontSize: 18, fontWeight: 700, flex: 1, lineClamp: 1 }}>
            {str(config, "name").trim() || "Your name"}
          </div>
          {bool(config, "showBadge", true) && (
            <div
              style={{
                display: "flex",
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: 1,
                padding: "3px 8px",
                borderRadius: 6,
                background: t.accent,
                color: t.onAccent,
              }}
            >
              {(str(config, "role").trim() || "MAINTAINER").toUpperCase()}
            </div>
          )}
        </div>
        {since && (
          <div style={{ display: "flex", fontSize: 13, color: t.textMuted, marginTop: 4 }}>
            Contributing to open source since {since}
          </div>
        )}
        {projects.length === 0 ? (
          <div style={{ display: "flex", marginTop: 14, fontSize: 13, color: t.textMuted }}>
            No contributions added yet.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 14 }}>
            {projects.map((p, i) => (
              <div
                key={i}
                style={{ display: "flex", gap: 8, fontFamily: t.fontMono, fontSize: 13 }}
              >
                <div
                  style={{
                    display: "flex",
                    width: 6,
                    height: 6,
                    marginTop: 6,
                    background: t.accentAlt,
                    flexShrink: 0,
                  }}
                />
                <span style={{ display: "flex", flex: 1, lineClamp: 2 }}>{p}</span>
              </div>
            ))}
          </div>
        )}
        {str(config, "sponsorsUrl").trim() && (
          <div style={{ display: "flex", marginTop: 14, fontSize: 13, color: t.accent }}>
            Sponsor this work
          </div>
        )}
      </Card>
    );
  },
};
