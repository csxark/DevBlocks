import { readableOn } from "../engine/theme-adapter.ts";

/**
 * Controlled icon source: monogram badges with each technology's brand color. Nothing is downloaded.
 * Unknown technologies fall back to the theme accent and their first letters.
 */
const ICONS: Record<string, { mark: string; color: string }> = {
  typescript: { mark: "TS", color: "#3178c6" },
  javascript: { mark: "JS", color: "#f7df1e" },
  react: { mark: "Re", color: "#61dafb" },
  "next.js": { mark: "N", color: "#111111" },
  nextjs: { mark: "N", color: "#111111" },
  vue: { mark: "V", color: "#42b883" },
  svelte: { mark: "S", color: "#ff3e00" },
  angular: { mark: "A", color: "#dd0031" },
  "node.js": { mark: "No", color: "#5fa04e" },
  node: { mark: "No", color: "#5fa04e" },
  deno: { mark: "De", color: "#70ffaf" },
  bun: { mark: "Bu", color: "#fbf0df" },
  python: { mark: "Py", color: "#3776ab" },
  go: { mark: "Go", color: "#00add8" },
  rust: { mark: "Rs", color: "#dea584" },
  java: { mark: "Jv", color: "#e76f00" },
  kotlin: { mark: "Kt", color: "#7f52ff" },
  swift: { mark: "Sw", color: "#f05138" },
  "c++": { mark: "C++", color: "#00599c" },
  c: { mark: "C", color: "#a8b9cc" },
  "c#": { mark: "C#", color: "#512bd4" },
  ruby: { mark: "Rb", color: "#cc342d" },
  php: { mark: "Php", color: "#777bb4" },
  elixir: { mark: "Ex", color: "#4b275f" },
  html: { mark: "H", color: "#e34f26" },
  css: { mark: "C", color: "#1572b6" },
  tailwind: { mark: "Tw", color: "#06b6d4" },
  "tailwind css": { mark: "Tw", color: "#06b6d4" },
  postgresql: { mark: "Pg", color: "#4169e1" },
  postgres: { mark: "Pg", color: "#4169e1" },
  mysql: { mark: "My", color: "#4479a1" },
  mongodb: { mark: "Mo", color: "#47a248" },
  redis: { mark: "Rd", color: "#dc382d" },
  sqlite: { mark: "Sq", color: "#003b57" },
  docker: { mark: "Dk", color: "#2496ed" },
  kubernetes: { mark: "K8", color: "#326ce5" },
  aws: { mark: "AWS", color: "#ff9900" },
  git: { mark: "Git", color: "#f05032" },
  github: { mark: "GH", color: "#24292f" },
  linux: { mark: "Lx", color: "#fcc624" },
  graphql: { mark: "GQ", color: "#e10098" },
  vite: { mark: "Vi", color: "#646cff" },
  figma: { mark: "Fi", color: "#f24e1e" },
};

export function techIcon(
  name: string,
  fallback: string,
): { mark: string; color: string; text: string } {
  const hit = ICONS[name.trim().toLowerCase()];
  const color = hit?.color ?? fallback;
  const mark = hit?.mark ?? (Array.from(name.trim()).slice(0, 2).join("") || "?");
  return { mark, color, text: readableOn(color) };
}

export function TechIcon({
  name,
  fallback,
  size = 22,
}: {
  name: string;
  fallback: string;
  size?: number;
}) {
  const i = techIcon(name, fallback);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        borderRadius: Math.round(size / 4),
        background: i.color,
        color: i.text,
        fontSize: Math.round(size * (i.mark.length > 2 ? 0.36 : 0.46)),
        fontWeight: 700,
        flexShrink: 0,
      }}
    >
      {i.mark}
    </div>
  );
}
