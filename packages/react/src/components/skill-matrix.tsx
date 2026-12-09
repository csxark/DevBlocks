import type { RenderProps } from "@devblocks/core";
import { bool, list, num, str } from "@devblocks/core";
import { Chip, Frame } from "../frame.tsx";

export function SkillMatrixBlock({ config, theme }: RenderProps) {
  const t = theme.tokens;
  const skills = list(config, "skills");
  const gap = num(config, "spacing", 8);
  const icons = bool(config, "showIcons", true);
  const pills = str(config, "layout") === "pills";
  return (
    <Frame theme={theme} style={{ padding: 22 }}>
      <div
        style={{
          fontSize: 13,
          fontWeight: 600,
          color: t.muted,
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          marginBottom: 14,
        }}
      >
        Skills
      </div>
      {skills.length === 0 ? (
        <div style={{ color: t.muted, fontSize: 14 }}>
          Add skills in your profile to get started.
        </div>
      ) : pills ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap }}>
          {skills.map((s) => (
            <Chip key={s} theme={theme}>
              {icons && <Dot c={t.accent} />}
              {s}
            </Chip>
          ))}
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${num(config, "columns", 3)}, minmax(0, 1fr))`,
            gap,
          }}
        >
          {skills.map((s) => (
            <div
              key={s}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 12px",
                borderRadius: 8,
                background: t.surface,
                border: `1px solid ${t.border}`,
                fontSize: 13,
                minWidth: 0,
              }}
            >
              {icons && (
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    background: t.accent,
                    color: t.background,
                    display: "grid",
                    placeItems: "center",
                    fontSize: 11,
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {s.slice(0, 2)}
                </span>
              )}
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {s}
              </span>
            </div>
          ))}
        </div>
      )}
    </Frame>
  );
}
const Dot = ({ c }: { c: string }) => (
  <span style={{ width: 6, height: 6, borderRadius: 9, background: c }} />
);
