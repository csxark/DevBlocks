import type { RenderProps } from "@devblocks/core";
import { bool, hash, num, str } from "@devblocks/core";
import { Frame, FONT_MONO } from "../frame.tsx";

export function ContributionTimelineBlock({ config, theme }: RenderProps) {
  const t = theme.tokens;
  const weeks = num(config, "weeks", 26);
  const u = str(config, "username", "dev");
  const level = (i: number) => hash(`${u}:${i}`) % 5;
  const color = (l: number) => (l === 0 ? t.surface : `color-mix(in srgb, ${t.accentAlt} ${l * 25}%, ${t.surface})`);
  return (
    <Frame theme={theme} style={{ padding: 20, overflowX: "auto" }}>
      <div style={{ fontSize: 13, color: t.muted, marginBottom: 12 }}>{str(config, "username")} · last {weeks} weeks</div>
      <div style={{ display: "grid", gridAutoFlow: "column", gridTemplateRows: "repeat(7, 10px)", gap: 3, width: "max-content" }}>
        {Array.from({ length: weeks * 7 }, (_, i) => <span key={i} style={{ width: 10, height: 10, borderRadius: 2, background: color(level(i)) }} />)}
      </div>
      {bool(config, "showLabels", true) && (
        <div style={{ display: "flex", justifyContent: "space-between", width: weeks * 13 - 3, marginTop: 6, fontSize: 10, color: t.muted, fontFamily: FONT_MONO }}>
          <span>{weeks}w ago</span><span>{Math.round(weeks / 2)}w ago</span><span>now</span>
        </div>
      )}
      {bool(config, "showLegend", true) && (
        <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 12, fontSize: 11, color: t.muted }}>
          Less {[0, 1, 2, 3, 4].map((l) => <span key={l} style={{ width: 10, height: 10, borderRadius: 2, background: color(l) }} />)} More
        </div>
      )}
    </Frame>
  );
}
