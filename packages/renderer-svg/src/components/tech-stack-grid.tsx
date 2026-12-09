import { bool, list } from "@devblocks/core";
import type { SvgComponentRenderer } from "../types/renderer.types.ts";
import { Card, Chip } from "./primitives.tsx";
import { TechIcon } from "./tech-icons.tsx";

const GROUPS = [
  ["frontend", "frontend/"],
  ["backend", "backend/"],
  ["tooling", "tooling/"],
] as const;

export const techStackGridSvg: SvgComponentRenderer = {
  componentId: "devblocks/tech-stack-grid",
  version: "1.0.0",
  width: () => 520,
  render: ({ config, theme: t }) => {
    const headings = bool(config, "showHeadings", true);
    const groups = GROUPS.map(([k, label]) => ({ k, label, items: list(config, k) })).filter(
      (g) => g.items.length > 0,
    );
    return (
      <Card theme={t} style={{ gap: 16 }}>
        {groups.length === 0 && (
          <div style={{ display: "flex", color: t.textMuted, fontSize: 14 }}>
            No technologies added yet.
          </div>
        )}
        {groups.map((g) => (
          <div key={g.k} style={{ display: "flex", flexDirection: "column" }}>
            {headings && (
              <div
                style={{
                  display: "flex",
                  fontSize: 12,
                  color: t.textMuted,
                  marginBottom: 8,
                  fontFamily: t.fontMono,
                }}
              >
                {g.label}
              </div>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {g.items.map((i, n) => (
                <Chip key={n} theme={t} icon={<TechIcon name={i} fallback={t.accent} size={14} />}>
                  {i}
                </Chip>
              ))}
            </div>
          </div>
        ))}
      </Card>
    );
  },
};
