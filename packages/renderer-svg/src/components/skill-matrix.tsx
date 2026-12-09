import { bool, list, num, str } from "@devblocks/core";
import type { SvgComponentRenderer } from "../types/renderer.types.ts";
import { Card, Chip } from "./primitives.tsx";
import { TechIcon } from "./tech-icons.tsx";

const WIDTH = 520;

export const skillMatrixSvg: SvgComponentRenderer = {
  componentId: "devblocks/skill-matrix",
  version: "1.0.0",
  width: () => WIDTH,
  render: ({ config, theme: t }) => {
    const skills = list(config, "skills");
    const gap = Math.min(20, Math.max(4, num(config, "spacing", 8)));
    const cols = Math.min(6, Math.max(2, Math.round(num(config, "columns", 3))));
    const icons = bool(config, "showIcons", true);
    const pills = str(config, "layout") === "pills";
    const inner = WIDTH - t.padding * 2 - t.borderWidth * 2;
    const cell = Math.floor((inner - gap * (cols - 1)) / cols);
    return (
      <Card theme={t}>
        <div
          style={{
            display: "flex",
            fontSize: 12,
            fontWeight: 700,
            color: t.textMuted,
            letterSpacing: 1.2,
            marginBottom: 14,
          }}
        >
          SKILLS
        </div>
        {skills.length === 0 ? (
          <div style={{ display: "flex", color: t.textMuted, fontSize: 14 }}>
            No skills added yet.
          </div>
        ) : pills ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap }}>
            {skills.map((s, i) => (
              <Chip
                key={i}
                theme={t}
                {...(icons ? { icon: <TechIcon name={s} fallback={t.accent} size={14} /> } : {})}
              >
                {s}
              </Chip>
            ))}
          </div>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap }}>
            {skills.map((s, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  width: cell - 22,
                  padding: "9px 10px",
                  borderRadius: 8,
                  background: t.surface,
                  border: `1px solid ${t.border}`,
                  fontSize: 13,
                }}
              >
                {icons && <TechIcon name={s} fallback={t.accent} />}
                <div
                  style={{
                    display: "flex",
                    flex: 1,
                    minWidth: 0,
                    overflow: "hidden",
                    whiteSpace: "nowrap",
                    textOverflow: "ellipsis",
                  }}
                >
                  {s}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    );
  },
};
