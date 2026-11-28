import { bool, hash, num, str } from "@devblocks/core";
import { mix } from "../engine/theme-adapter.ts";
import type { SvgComponentRenderer } from "../types/renderer.types.ts";
import { Card, SampleBadge } from "./primitives.tsx";

const CELL = 10, GAP = 3;
const clampWeeks = (c: Parameters<SvgComponentRenderer["width"]>[0]) => Math.min(52, Math.max(8, Math.round(num(c, "weeks", 26))));

/** Sample level for a cell: deterministic from the username, never random and never real data. */
export const sampleLevel = (user: string, i: number) => hash(`${user}:${i}`) % 5;

export const contributionTimelineSvg: SvgComponentRenderer = {
  componentId: "devblocks/contribution-timeline", version: "1.0.0",
  width: (c) => Math.max(520, clampWeeks(c) * (CELL + GAP) + 48),
  render: ({ config, theme: t }) => {
    const weeks = clampWeeks(config);
    const user = str(config, "username").trim() || "dev";
    const color = (l: number) => (l === 0 ? t.surface : mix(t.accentAlt, t.surface, l * 25));
    const labels = bool(config, "showLabels", true);
    const marks = [weeks, Math.round(weeks / 2), 0];
    return (
      <Card theme={t} style={{ padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 12 }}>
          <div style={{ display: "flex", fontSize: 13, color: t.textMuted, flex: 1, lineClamp: 1 }}>{user} · last {weeks} weeks</div>
          <SampleBadge theme={t} text="SAMPLE PATTERN" />
        </div>
        <div style={{ display: "flex", gap: GAP }}>
          {Array.from({ length: weeks }, (_, w) => (
            <div key={w} style={{ display: "flex", flexDirection: "column", gap: GAP }}>
              {Array.from({ length: 7 }, (_, d) => <div key={d} style={{ display: "flex", width: CELL, height: CELL, borderRadius: 2, background: color(sampleLevel(user, w * 7 + d)) }} />)}
            </div>
          ))}
        </div>
        {labels && (
          <div style={{ display: "flex", justifyContent: "space-between", width: weeks * (CELL + GAP) - GAP, marginTop: 6, fontSize: 10, color: t.textMuted, fontFamily: t.fontMono }}>
            {marks.map((m) => <div key={m} style={{ display: "flex" }}>{m === 0 ? "now" : `${m}w ago`}</div>)}
          </div>
        )}
        {bool(config, "showLegend", true) && (
          <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 12, fontSize: 11, color: t.textMuted }}>
            <div style={{ display: "flex", marginRight: 2 }}>Less</div>
            {[0, 1, 2, 3, 4].map((l) => <div key={l} style={{ display: "flex", width: CELL, height: CELL, borderRadius: 2, background: color(l) }} />)}
            <div style={{ display: "flex", marginLeft: 2 }}>More</div>
          </div>
        )}
      </Card>
    );
  },
};
