import { list, str } from "@devblocks/core";
import { displayUrl, resolveImage } from "../engine/asset-resolver.ts";
import { mix } from "../engine/theme-adapter.ts";
import type { SvgComponentRenderer } from "../types/renderer.types.ts";
import { Card } from "./primitives.tsx";

export const profileHeroSvg: SvgComponentRenderer = {
  componentId: "devblocks/profile-hero",
  version: "1.0.0",
  width: () => 520,
  accent: (c) => str(c, "accent") || undefined,
  render: ({ config, theme: t }) => {
    const name = str(config, "name").trim() || "Your name";
    const user = str(config, "username").trim();
    const tagline = str(config, "tagline").trim();
    const bio = str(config, "bio").trim();
    const links = list(config, "links");
    const bg = str(config, "background", "solid");
    const avatar = resolveImage(str(config, "avatarUrl"));
    const initials =
      name
        .split(/\s+/)
        .map((p) => Array.from(p)[0] ?? "")
        .join("")
        .slice(0, 2)
        .toUpperCase() || "?";
    const line = mix(t.border, t.background, 45);
    return (
      <Card theme={t} style={{ padding: 28, position: "relative", overflow: "hidden" }}>
        {bg === "grid" &&
          Array.from({ length: 24 }, (_, i) => (
            <div
              key={`v${i}`}
              style={{
                display: "flex",
                position: "absolute",
                top: 0,
                bottom: 0,
                left: (i + 1) * 22,
                width: 1,
                background: line,
              }}
            />
          ))}
        {bg === "grid" &&
          Array.from({ length: 16 }, (_, i) => (
            <div
              key={`h${i}`}
              style={{
                display: "flex",
                position: "absolute",
                left: 0,
                right: 0,
                top: (i + 1) * 22,
                height: 1,
                background: line,
              }}
            />
          ))}
        {bg === "bar" && (
          <div
            style={{
              display: "flex",
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 4,
              background: t.accent,
            }}
          />
        )}
        <div style={{ display: "flex", flexDirection: "column", position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {avatar ? (
              <img
                src={avatar}
                width={64}
                height={64}
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 999,
                  border: `2px solid ${t.accent}`,
                  objectFit: "cover",
                }}
              />
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 64,
                  height: 64,
                  flexShrink: 0,
                  borderRadius: 999,
                  background: t.surface,
                  border: `2px solid ${t.accent}`,
                  fontSize: 22,
                  fontWeight: 700,
                  color: t.text,
                }}
              >
                {initials}
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
              <div
                style={{
                  display: "flex",
                  fontSize: 24,
                  fontWeight: t.headingWeight,
                  letterSpacing: -0.4,
                  lineClamp: 2,
                }}
              >
                {name}
              </div>
              {user && (
                <div
                  style={{
                    display: "flex",
                    fontFamily: t.fontMono,
                    fontSize: 13,
                    color: t.accent,
                    marginTop: 2,
                  }}
                >
                  @{user}
                </div>
              )}
            </div>
          </div>
          {tagline && (
            <div
              style={{
                display: "flex",
                marginTop: 16,
                fontSize: 15,
                lineHeight: 1.5,
                color: t.text,
                lineClamp: 3,
              }}
            >
              {tagline}
            </div>
          )}
          {bio && (
            <div
              style={{
                display: "flex",
                marginTop: 8,
                fontSize: 13,
                lineHeight: 1.55,
                color: t.textMuted,
                lineClamp: 4,
              }}
            >
              {bio}
            </div>
          )}
          {links.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 16 }}>
              {links.slice(0, 4).map((l) => (
                <div
                  key={l}
                  style={{
                    display: "flex",
                    fontFamily: t.fontMono,
                    fontSize: 12,
                    color: t.textMuted,
                  }}
                >
                  {displayUrl(l)}
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    );
  },
};
