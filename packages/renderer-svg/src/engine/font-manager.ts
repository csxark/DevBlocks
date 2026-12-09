/**
 * Font provider system for SVG rendering. Only registered font packs are used: nothing is fetched from
 * remote font services and system fonts are never consulted. The Latin pack is always on; other packs are
 * opt-in and only loaded when the text being rendered needs them. Licenses: docs/RENDERING_ENGINE.md.
 */
import {
  CYRILLIC_RANGES,
  GREEK_RANGES,
  LATIN_RANGES,
  type CodepointRange,
} from "../fonts/ranges.ts";

export const FONT_SANS = "Inter";
export const FONT_MONO = "JetBrains Mono";

export interface FontFile {
  family: string;
  weight: 400 | 700;
  style: "normal";
  pkg: string;
  file: string;
}

/** Returns the bytes of one font file. Browser, worker, Node and tests each supply one. */
export type FontLoader = (font: FontFile) => Promise<ArrayBuffer>;

export interface FontPack {
  /** Stable id; part of every render cache key that uses the pack. */
  id: string;
  label: string;
  files: FontFile[];
  /** Code points every file in the pack has a glyph for (validated against the font's cmap in tests). */
  ranges: readonly CodepointRange[];
  license: string;
  /** Optional loader for files that are not bundled (for example a local CJK font the app supplies). */
  load?: FontLoader;
}

const inter = (subset: string, weight: 400 | 700): FontFile => ({
  family: subset === "latin" ? FONT_SANS : `${FONT_SANS} ${subset}`,
  weight,
  style: "normal",
  pkg: "@fontsource/inter",
  file: `inter-${subset}-${weight}-normal.woff`,
});
const mono = (weight: 400 | 700): FontFile => ({
  family: FONT_MONO,
  weight,
  style: "normal",
  pkg: "@fontsource/jetbrains-mono",
  file: `jetbrains-mono-latin-${weight}-normal.woff`,
});

export const LATIN_PACK: FontPack = {
  id: "latin",
  label: "Latin (Inter + JetBrains Mono)",
  files: [inter("latin", 400), inter("latin", 700), mono(400), mono(700)],
  ranges: LATIN_RANGES,
  license: "SIL Open Font License 1.1",
};
/** Optional: Inter Cyrillic, about 20 KB. Not registered by default. */
export const CYRILLIC_PACK: FontPack = {
  id: "cyrillic",
  label: "Cyrillic (Inter)",
  files: [inter("cyrillic", 400), inter("cyrillic", 700)],
  ranges: CYRILLIC_RANGES,
  license: "SIL Open Font License 1.1",
};
/** Optional: Inter Greek, about 20 KB. Not registered by default. */
export const GREEK_PACK: FontPack = {
  id: "greek",
  label: "Greek (Inter)",
  files: [inter("greek", 400), inter("greek", 700)],
  ranges: GREEK_RANGES,
  license: "SIL Open Font License 1.1",
};
/** Files bundled with the package (Latin + the optional Cyrillic and Greek packs). */
export const BUNDLED_FONT_FILES: FontFile[] = [LATIN_PACK, CYRILLIC_PACK, GREEK_PACK].flatMap(
  (p) => p.files,
);
/** Files of the default pack, kept for compatibility. */
export const FONT_FILES: FontFile[] = LATIN_PACK.files;

export interface LoadedFont {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 700;
  style: "normal";
}

let loader: FontLoader | null = null;
const packs = new Map<string, FontPack>([[LATIN_PACK.id, LATIN_PACK]]);
const cache = new Map<string, Promise<LoadedFont[]>>();

export function setFontLoader(l: FontLoader) {
  loader = l;
  cache.clear();
}
export function hasFontLoader() {
  return loader !== null;
}

/** Adds an optional font pack. Packs are used only when rendered text contains characters they cover. */
export function registerFontPack(pack: FontPack) {
  if (!/^[a-z0-9-]+$/.test(pack.id))
    throw new Error(`Font pack id “${pack.id}” must be lowercase letters, digits and hyphens.`);
  if (pack.files.length === 0) throw new Error(`Font pack “${pack.id}” has no files.`);
  packs.set(pack.id, pack);
  cache.delete(pack.id);
}
export function unregisterFontPack(id: string) {
  if (id !== LATIN_PACK.id) {
    packs.delete(id);
    cache.delete(id);
  }
}
export const listFontPacks = (): FontPack[] => [...packs.values()];

const covers = (ranges: readonly CodepointRange[], cp: number) =>
  ranges.some((r) => (typeof r === "number" ? r === cp : cp >= r[0] && cp <= r[1]));

/** Emoji and pictographs: drawn by the emoji provider when one is set, never by text fonts. */
export const isEmoji = (cp: number) =>
  (cp >= 0x1f300 && cp <= 0x1faff) ||
  (cp >= 0x2600 && cp <= 0x27bf) ||
  (cp >= 0x1f000 && cp <= 0x1f2ff);

export interface FontCoverage {
  /** Ids of packs needed for this text, always starting with "latin". */
  packs: string[];
  /** Characters no registered pack (or emoji provider) can draw. They are left out of the SVG. */
  missing: string[];
  /** Emoji handed to the emoji provider. */
  emoji: string[];
}

/** Works out which registered packs cover the characters in `text`. Whitespace and control characters are ignored. */
export function analyzeCoverage(text: string, opts: { emoji?: boolean } = {}): FontCoverage {
  const need = new Set<string>([LATIN_PACK.id]);
  const missing = new Set<string>();
  const emoji = new Set<string>();
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp < 0x20 || cp === 0x7f || /\s/.test(ch) || cp === 0xfe0f || cp === 0x200d) continue;
    if (covers(LATIN_PACK.ranges, cp)) continue;
    const pack = [...packs.values()].find((p) => p.id !== LATIN_PACK.id && covers(p.ranges, cp));
    if (pack) need.add(pack.id);
    else if (opts.emoji && isEmoji(cp)) emoji.add(ch);
    else missing.add(ch);
  }
  return {
    packs: [...need].sort((a, b) => (a === "latin" ? -1 : b === "latin" ? 1 : a.localeCompare(b))),
    missing: [...missing],
    emoji: [...emoji],
  };
}

function loadPack(pack: FontPack): Promise<LoadedFont[]> {
  const l = pack.load ?? loader;
  if (!l)
    return Promise.reject(new Error("No font loader configured. Call setFontLoader() first."));
  let p = cache.get(pack.id);
  if (!p) {
    p = Promise.all(
      pack.files.map(async (f) => {
        const data = await l(f);
        if (!data || typeof data.byteLength !== "number" || data.byteLength < 1000)
          throw new Error(`${f.file} is empty or unreadable`);
        return { name: f.family, data, weight: f.weight, style: f.style };
      }),
    );
    cache.set(pack.id, p);
    p.catch(() => cache.delete(pack.id));
  }
  return p;
}

/** Loads the given packs (default: Latin only) once each and reuses the bytes. Latin always comes first. */
export async function loadFonts(packIds: string[] = [LATIN_PACK.id]): Promise<LoadedFont[]> {
  const ids = [LATIN_PACK.id, ...packIds.filter((id) => id !== LATIN_PACK.id)];
  const lists = await Promise.all(
    ids.map((id) => {
      const pack = packs.get(id);
      return pack
        ? loadPack(pack)
        : Promise.reject(new Error(`Font pack “${id}” is not registered.`));
    }),
  );
  return lists.flat();
}

/** Emoji provider: returns a PNG/JPEG/WebP/GIF data URL for one emoji, from local assets only. */
export type EmojiProvider = (emoji: string) => string | undefined | Promise<string | undefined>;
let emojiProvider: EmojiProvider | null = null;
export function setEmojiProvider(p: EmojiProvider | null) {
  emojiProvider = p;
}
export const getEmojiProvider = () => emojiProvider;
