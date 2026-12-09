import type { RenderProps } from "@devblocks/core";
import { bool, isValidUrl, list, str } from "@devblocks/core";
import { Frame, FONT_MONO } from "../frame.tsx";

export function MaintainerCardBlock({ config, theme }: RenderProps) {
  const t = theme.tokens;
  return (
    <Frame theme={theme} style={{ padding: 22 }}>
      <div
        style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}
      >
        <div style={{ fontSize: 17, fontWeight: 650 }}>{str(config, "name") || "Your name"}</div>
        {bool(config, "showBadge", true) && (
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              padding: "3px 8px",
              borderRadius: 6,
              background: t.accent,
              color: t.background,
              flexShrink: 0,
            }}
          >
            {(str(config, "role") || "Maintainer").toUpperCase()}
          </span>
        )}
      </div>
      {str(config, "since") && (
        <div style={{ fontSize: 13, color: t.muted, marginTop: 4 }}>
          Contributing to open source since {str(config, "since")}
        </div>
      )}
      {list(config, "projects").length === 0 && (
        <div style={{ marginTop: 14, fontSize: 13, color: t.muted }}>
          Add open-source contributions in your profile.
        </div>
      )}
      <ul style={{ marginTop: 14, display: "grid", gap: 6, listStyle: "none", padding: 0 }}>
        {list(config, "projects").map((p) => (
          <li key={p} style={{ fontFamily: FONT_MONO, fontSize: 13, display: "flex", gap: 8 }}>
            <span aria-hidden="true" style={{ color: t.accentAlt }}>
              ▸
            </span>
            {p}
          </li>
        ))}
      </ul>
      {str(config, "sponsorsUrl") &&
        (isValidUrl(str(config, "sponsorsUrl")) ? (
          <a
            href={str(config, "sponsorsUrl")}
            rel="noopener noreferrer"
            style={{ display: "inline-block", marginTop: 14, fontSize: 13, color: t.accent }}
          >
            <span aria-hidden="true">♥ </span>Sponsor this work
          </a>
        ) : (
          <div style={{ marginTop: 14, fontSize: 13, color: t.accent }}>
            <span aria-hidden="true">♥ </span>Sponsor this work
          </div>
        ))}
    </Frame>
  );
}
