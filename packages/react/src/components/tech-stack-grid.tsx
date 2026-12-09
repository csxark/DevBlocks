import type { RenderProps } from "@devblocks/core";
import { bool, list } from "@devblocks/core";
import { Chip, Frame, FONT_MONO } from "../frame.tsx";

const GROUPS = [
  ["frontend", "Frontend"],
  ["backend", "Backend"],
  ["tooling", "Tooling"],
] as const;

export function TechStackGridBlock({ config, theme }: RenderProps) {
  const t = theme.tokens;
  const headings = bool(config, "showHeadings", true);
  return (
    <Frame theme={theme} style={{ padding: 22, display: "grid", gap: 16 }}>
      {GROUPS.every(([key]) => list(config, key).length === 0) && (
        <div style={{ color: t.muted, fontSize: 14 }}>Add technologies to get started.</div>
      )}
      {GROUPS.map(([key, label]) => {
        const items = list(config, key);
        if (items.length === 0) return null;
        return (
          <div key={key}>
            {headings && (
              <div style={{ fontSize: 12, color: t.muted, marginBottom: 8, fontFamily: FONT_MONO }}>
                {label.toLowerCase()}/
              </div>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {items.map((i) => (
                <Chip key={i} theme={theme}>
                  {i}
                </Chip>
              ))}
            </div>
          </div>
        );
      })}
    </Frame>
  );
}
