import type { RenderProps } from "@devblocks/core";
import { bool, formatCount, isValidUrl, list, num, str } from "@devblocks/core";
import { Chip, Frame, FONT_MONO } from "../frame.tsx";

export function ProjectShowcaseBlock({ config, theme }: RenderProps) {
  const t = theme.tokens;
  const compact = str(config, "layout") === "compact";
  const repo = str(config, "repoUrl").replace(/^https?:\/\/(www\.)?/, "");
  const stars = num(config, "stars");
  const starsAvailable = bool(config, "starsAvailable") || stars > 0;
  const starsSource = str(config, "starsSource", "manual");
  return (
    <Frame theme={theme} style={{ padding: compact ? 16 : 22 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: 12,
        }}
      >
        <div
          style={{
            fontSize: compact ? 15 : 18,
            fontWeight: 650,
            color: t.accent,
            minWidth: 0,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {str(config, "title") || "Add a project in your profile"}
        </div>
        {starsAvailable && (
          <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: t.muted, flexShrink: 0 }}>
            ★ {formatCount(stars)} <span style={{ fontSize: 10 }}>({starsSource})</span>
            {num(config, "forks") > 0 ? ` · ${formatCount(num(config, "forks"))} forks` : ""}
          </div>
        )}
      </div>
      {str(config, "status") && (
        <div style={{ marginTop: 6, fontSize: 11, color: t.accentAlt, fontFamily: FONT_MONO }}>
          ● {str(config, "status")}
        </div>
      )}
      {str(config, "updatedAt") && (
        <div style={{ marginTop: 6, fontSize: 11, color: t.muted }}>
          Last updated {str(config, "updatedAt").slice(0, 10)}
        </div>
      )}
      {starsSource === "github" && (
        <div style={{ marginTop: 6, fontSize: 11, color: t.muted }}>
          GitHub public data ·{" "}
          {str(config, "dataFreshness") === "stale" ? "cached" : "current at retrieval"}
        </div>
      )}
      {!compact && (
        <p style={{ marginTop: 8, fontSize: 14, lineHeight: 1.55, color: t.muted }}>
          {str(config, "description")}
        </p>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
        {list(config, "tags").map((tag) => (
          <Chip key={tag} theme={theme}>
            {tag}
          </Chip>
        ))}
      </div>
      {repo &&
        (isValidUrl(str(config, "repoUrl")) ? (
          <a
            href={str(config, "repoUrl")}
            rel="noopener noreferrer"
            style={{
              display: "inline-block",
              marginTop: 12,
              fontFamily: FONT_MONO,
              fontSize: 12,
              color: t.muted,
            }}
          >
            {repo}
          </a>
        ) : (
          <div style={{ marginTop: 12, fontFamily: FONT_MONO, fontSize: 12, color: t.muted }}>
            {repo}
          </div>
        ))}
    </Frame>
  );
}
