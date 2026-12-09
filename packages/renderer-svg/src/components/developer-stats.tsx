import { num, str } from "@devblocks/core";
import { mockStats } from "@devblocks/registry";
import type { SvgComponentRenderer } from "../types/renderer.types.ts";
import { Card, SampleBadge } from "./primitives.tsx";

export const developerStatsSvg: SvgComponentRenderer = {
  componentId: "devblocks/developer-stats",
  version: "1.0.0",
  width: (c) => Math.min(600, Math.max(300, num(c, "width", 440))),
  render: ({ config, theme: t }) => {
    const user = str(config, "username").trim() || "your-username";
    const stats = mockStats(config);
    const grid = str(config, "layout") === "grid";
    const actual = str(config, "dataStatus") === "fresh" || str(config, "dataStatus") === "stale";
    const dataLabel = actual
      ? str(config, "dataStatus") === "stale"
        ? "Cached GitHub data"
        : "GitHub public data · current at retrieval"
      : "Sample numbers · not live GitHub data";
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
          <div
            style={{
              display: "flex",
              fontSize: 16,
              fontWeight: 700,
              color: t.accent,
              flex: 1,
              lineClamp: 1,
            }}
          >
            {user}'s GitHub stats
          </div>
          {!actual && <SampleBadge theme={t} />}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 11,
            color: t.textMuted,
            fontFamily: t.fontMono,
            marginTop: 4,
          }}
        >
          {dataLabel}
          {actual && str(config, "githubStats.fetchedAt")
            ? ` · ${str(config, "githubStats.fetchedAt")}`
            : ""}
        </div>
        {stats.length === 0 && (
          <div style={{ display: "flex", marginTop: 16, color: t.textMuted }}>
            {actual ? "GitHub metric unavailable." : "All statistics hidden."}
          </div>
        )}
        {grid ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
            {stats.map((s) => (
              <div
                key={s.label}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  width: "31%",
                  flexGrow: 1,
                  padding: "10px 12px",
                  borderRadius: 8,
                  background: t.surface,
                  border: `1px solid ${t.border}`,
                }}
              >
                <div
                  style={{ display: "flex", fontFamily: t.fontMono, fontSize: 18, fontWeight: 700 }}
                >
                  {s.value}
                </div>
                <div style={{ display: "flex", fontSize: 11, color: t.textMuted, marginTop: 2 }}>
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 16 }}>
            {stats.map((s) => (
              <div
                key={s.label}
                style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}
              >
                <div style={{ display: "flex", color: t.textMuted }}>{s.label}</div>
                <div style={{ display: "flex", fontFamily: t.fontMono, fontWeight: 700 }}>
                  {s.value}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    );
  },
};
