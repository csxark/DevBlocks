import { bool, formatCount, list, num, str } from "@devblocks/core";
import { displayUrl } from "../engine/asset-resolver.ts";
import type { SvgComponentRenderer } from "../types/renderer.types.ts";
import { Card, Chip, Dot } from "./primitives.tsx";
import { TechIcon } from "./tech-icons.tsx";

export const projectShowcaseSvg: SvgComponentRenderer = {
  componentId: "devblocks/project-showcase",
  version: "1.0.0",
  width: () => 480,
  render: ({ config, theme: t }) => {
    const compact = str(config, "layout") === "compact";
    const title = str(config, "title").trim() || "Add a project in your profile";
    const desc = str(config, "description").trim();
    const tags = list(config, "tags");
    const repo = displayUrl(str(config, "repoUrl"));
    const stars = num(config, "stars");
    const starsSource = str(config, "starsSource", "manual");
    const starsAvailable = bool(config, "starsAvailable") || stars > 0;
    const forks = num(config, "forks");
    const updatedAt = str(config, "updatedAt");
    const status = str(config, "status").trim();
    return (
      <Card theme={t} style={{ padding: compact ? 16 : t.padding }}>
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
              fontSize: compact ? 15 : 19,
              fontWeight: 700,
              color: t.accent,
              flex: 1,
              minWidth: 0,
              lineClamp: 1,
            }}
          >
            {title}
          </div>
          {starsAvailable && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                fontFamily: t.fontMono,
                fontSize: 13,
                color: t.textMuted,
                flexShrink: 0,
              }}
            >
              {formatCount(stars)} stars
              <span style={{ fontSize: 9, marginLeft: 4 }}>({starsSource})</span>
              {forks > 0 ? ` · ${formatCount(forks)} forks` : ""}
            </div>
          )}
        </div>
        {status && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              marginTop: 6,
              fontSize: 11,
              color: t.accentAlt,
              fontFamily: t.fontMono,
            }}
          >
            <Dot color={t.accentAlt} />
            {status}
          </div>
        )}
        {updatedAt && (
          <div style={{ display: "flex", marginTop: 6, fontSize: 11, color: t.textMuted }}>
            Last updated {updatedAt.slice(0, 10)}
          </div>
        )}
        {starsSource === "github" && (
          <div style={{ display: "flex", marginTop: 6, fontSize: 11, color: t.textMuted }}>
            GitHub public data ·{" "}
            {str(config, "dataFreshness") === "stale" ? "cached" : "current at retrieval"}
          </div>
        )}
        {!compact && desc && (
          <div
            style={{
              display: "flex",
              marginTop: 8,
              fontSize: 14,
              lineHeight: 1.55,
              color: t.textMuted,
              lineClamp: 4,
            }}
          >
            {desc}
          </div>
        )}
        {tags.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
            {tags.map((tag, i) => (
              <Chip key={i} theme={t} icon={<TechIcon name={tag} fallback={t.accent} size={12} />}>
                {tag}
              </Chip>
            ))}
          </div>
        )}
        {repo && (
          <div
            style={{
              display: "flex",
              marginTop: 12,
              fontFamily: t.fontMono,
              fontSize: 12,
              color: t.textMuted,
              lineClamp: 1,
            }}
          >
            {repo}
          </div>
        )}
      </Card>
    );
  },
};
