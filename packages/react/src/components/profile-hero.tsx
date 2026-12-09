import type { RenderProps } from "@devblocks/core";
import { list, str } from "@devblocks/core";
import { Frame, FONT_MONO } from "../frame.tsx";

function safeAvatar(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "avatars.githubusercontent.com"
      ? url.toString()
      : "";
  } catch {
    return "";
  }
}

export function ProfileHeroBlock({ config, theme }: RenderProps) {
  const t = theme.tokens;
  const accent = str(config, "accent") || t.accent;
  const bg = str(config, "background", "solid");
  const name = str(config, "name");
  const avatar = safeAvatar(str(config, "avatarUrl"));
  const initials = name
    .split(/\s+/)
    .map((p) => p[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const grid =
    bg === "grid"
      ? {
          backgroundImage: `linear-gradient(${t.border}55 1px, transparent 1px), linear-gradient(90deg, ${t.border}55 1px, transparent 1px)`,
          backgroundSize: "22px 22px",
        }
      : {};
  return (
    <Frame theme={theme} style={{ position: "relative", overflow: "hidden", padding: 28, ...grid }}>
      {bg === "bar" && (
        <div style={{ position: "absolute", inset: "0 0 auto 0", height: 4, background: accent }} />
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        {avatar ? (
          <img
            src={avatar}
            alt={name ? `${name} avatar` : "Avatar"}
            width={64}
            height={64}
            style={{
              width: 64,
              height: 64,
              borderRadius: 999,
              objectFit: "cover",
              border: `2px solid ${accent}`,
            }}
          />
        ) : (
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 999,
              display: "grid",
              placeItems: "center",
              background: t.surface,
              border: `2px solid ${accent}`,
              fontWeight: 600,
              fontSize: 20,
              flexShrink: 0,
            }}
          >
            {initials || "?"}
          </div>
        )}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 22, fontWeight: 650, letterSpacing: "-0.02em" }}>
            {name || "Your name"}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: accent }}>
            @{str(config, "username")}
          </div>
        </div>
      </div>
      {str(config, "tagline") && (
        <p style={{ marginTop: 16, fontSize: 15, lineHeight: 1.55, color: t.muted }}>
          {str(config, "tagline")}
        </p>
      )}
      {str(config, "bio") && (
        <p style={{ marginTop: 8, fontSize: 13, lineHeight: 1.55, color: t.muted }}>
          {str(config, "bio")}
        </p>
      )}
      {list(config, "links").length > 0 && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            marginTop: 14,
            fontFamily: FONT_MONO,
            fontSize: 12,
            color: t.muted,
          }}
        >
          {list(config, "links")
            .slice(0, 4)
            .map((l) => (
              <span key={l}>↗ {l.replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "")}</span>
            ))}
        </div>
      )}
    </Frame>
  );
}
