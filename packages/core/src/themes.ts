import type { ThemeDefinition } from "./types.ts";

type ColorTheme = Pick<ThemeDefinition, "id" | "name" | "description" | "dark" | "tokens">;

/** Shared non-color tokens. Themes may override any group later. */
const BASE = {
  typography: {
    fontSans: "Geist, -apple-system, Segoe UI, Helvetica, Arial, sans-serif",
    fontMono: "Geist Mono, ui-monospace, SFMono-Regular, Menlo, monospace",
    baseSize: 14,
    headingWeight: 600,
  },
  spacing: { unit: 4, cardPadding: 22, gap: 12 },
  borders: { radius: 12, width: 1 },
} as const;

const defineTheme = (t: ColorTheme): ThemeDefinition => ({
  ...t,
  typography: { ...BASE.typography },
  spacing: { ...BASE.spacing },
  borders: { ...BASE.borders },
  shadows: { card: t.dark ? "0 1px 2px rgba(0,0,0,0.4)" : "0 1px 2px rgba(31,35,40,0.08)" },
});

const colorThemes: ColorTheme[] = [
  {
    id: "github-dark",
    name: "GitHub Dark",
    description: "The familiar dimmed canvas of github.com.",
    dark: true,
    tokens: {
      background: "#0d1117",
      surface: "#161b22",
      border: "#30363d",
      foreground: "#e6edf3",
      muted: "#8b949e",
      accent: "#2f81f7",
      accentAlt: "#3fb950",
    },
  },
  {
    id: "github-light",
    name: "GitHub Light",
    description: "Clean, high-contrast and README-native.",
    dark: false,
    tokens: {
      background: "#ffffff",
      surface: "#f6f8fa",
      border: "#d0d7de",
      foreground: "#1f2328",
      muted: "#656d76",
      accent: "#0969da",
      accentAlt: "#1a7f37",
    },
  },
  {
    id: "dracula",
    name: "Dracula",
    description: "Purple-tinted dark with vivid pastels.",
    dark: true,
    tokens: {
      background: "#282a36",
      surface: "#343746",
      border: "#44475a",
      foreground: "#f8f8f2",
      muted: "#9aa0c2",
      accent: "#bd93f9",
      accentAlt: "#ff79c6",
    },
  },
  {
    id: "nord",
    name: "Nord",
    description: "Arctic, north-bluish calm.",
    dark: true,
    tokens: {
      background: "#2e3440",
      surface: "#3b4252",
      border: "#4c566a",
      foreground: "#eceff4",
      muted: "#a3adbf",
      accent: "#88c0d0",
      accentAlt: "#a3be8c",
    },
  },
  {
    id: "tokyo-night",
    name: "Tokyo Night",
    description: "Neon city lights after midnight.",
    dark: true,
    tokens: {
      background: "#1a1b26",
      surface: "#24283b",
      border: "#3b4261",
      foreground: "#c0caf5",
      muted: "#7f88b3",
      accent: "#7aa2f7",
      accentAlt: "#bb9af7",
    },
  },
  {
    id: "catppuccin-mocha",
    name: "Catppuccin Mocha",
    description: "Soothing pastel on warm dark.",
    dark: true,
    tokens: {
      background: "#1e1e2e",
      surface: "#313244",
      border: "#45475a",
      foreground: "#cdd6f4",
      muted: "#a6adc8",
      accent: "#cba6f7",
      accentAlt: "#f5c2e7",
    },
  },
  {
    id: "one-dark",
    name: "One Dark",
    description: "Atom's balanced classic.",
    dark: true,
    tokens: {
      background: "#282c34",
      surface: "#2f343f",
      border: "#3e4451",
      foreground: "#dcdfe4",
      muted: "#9da5b4",
      accent: "#61afef",
      accentAlt: "#e5c07b",
    },
  },
  {
    id: "cyberpunk",
    name: "Cyberpunk",
    description: "Hot yellow on deep black.",
    dark: true,
    tokens: {
      background: "#0a0a0f",
      surface: "#14141f",
      border: "#2a2a3d",
      foreground: "#f2f2f7",
      muted: "#9a9ab0",
      accent: "#fcee0a",
      accentAlt: "#00f0ff",
    },
  },
];

export const themes: ThemeDefinition[] = colorThemes.map(defineTheme);

export const defaultThemeId = "github-dark";

export function getTheme(id: string): ThemeDefinition {
  return themes.find((t) => t.id === id) ?? themes[0]!;
}
