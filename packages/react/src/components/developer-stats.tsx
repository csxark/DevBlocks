import type { RenderProps } from "@devblocks/core";
import { num, str } from "@devblocks/core";
import { mockStats } from "@devblocks/registry";
import { Frame, FONT_MONO } from "../frame.tsx";

export function DeveloperStatsBlock({ config, theme }: RenderProps) {
  const t = theme.tokens;
  const stats = mockStats(config);
  const actual = str(config, "dataStatus") === "fresh" || str(config, "dataStatus") === "stale";
  const dataLabel = actual
    ? str(config, "dataStatus") === "stale"
      ? "cached GitHub data"
      : "GitHub public data · current at retrieval"
    : "sample data · not live GitHub data";
  return (
    <Frame theme={theme} style={{ padding: 22, maxWidth: num(config, "width", 440) }}>
      <div style={{ fontSize: 15, fontWeight: 600, color: t.accent }}>
        {str(config, "username")}'s GitHub stats
      </div>
      <div style={{ fontSize: 11, color: t.muted, fontFamily: FONT_MONO, marginTop: 2 }}>
        {dataLabel}
        {actual && str(config, "githubStats.fetchedAt")
          ? ` · ${str(config, "githubStats.fetchedAt")}`
          : ""}
      </div>
      {str(config, "layout") === "grid" ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 8,
            marginTop: 16,
          }}
        >
          {stats.map((s) => (
            <div
              key={s.label}
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                background: t.surface,
                border: `1px solid ${t.border}`,
              }}
            >
              <div style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700 }}>{s.value}</div>
              <div style={{ fontSize: 11, color: t.muted }}>{s.label}</div>
            </div>
          ))}
          {stats.length === 0 && (
            <span style={{ color: t.muted }}>
              {actual ? "GitHub metric unavailable." : "All statistics hidden."}
            </span>
          )}
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto",
            rowGap: 10,
            marginTop: 16,
            fontSize: 14,
          }}
        >
          {stats.map((s) => (
            <div key={s.label} style={{ display: "contents" }}>
              <span style={{ color: t.muted }}>{s.label}</span>
              <span style={{ fontWeight: 600, fontFamily: FONT_MONO }}>{s.value}</span>
            </div>
          ))}
          {stats.length === 0 && (
            <span style={{ color: t.muted }}>
              {actual ? "GitHub metric unavailable." : "All statistics hidden."}
            </span>
          )}
        </div>
      )}
    </Frame>
  );
}
