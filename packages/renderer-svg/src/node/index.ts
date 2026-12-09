import { readFile, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFontLoader, type FontLoader } from "../engine/font-manager.ts";
import { setLayoutLoader, type LayoutLoader } from "../engine/layout-wasm.ts";

/** Largest asset accepted; the bundled woff files are ~10–100 KB, layout.wasm ~520 KB. */
const MAX_BYTES = 4_000_000;

function here(): string | null {
  try {
    return path.dirname(fileURLToPath(import.meta.url));
  } catch {
    return null;
  }
}

/**
 * Candidate locations, in order: the package's own dist/fonts (published tarball), next to a single-file
 * bundle such as the CLI (./fonts), then the @fontsource package (workspace development).
 */
function fontCandidates(pkg: string, file: string): string[] {
  const out: string[] = [];
  const dir = here();
  if (dir) out.push(path.join(dir, "..", "fonts", file), path.join(dir, "fonts", file));
  try {
    out.push(createRequire(import.meta.url).resolve(`${pkg}/files/${file}`));
  } catch {
    /* not installed */
  }
  return out;
}

async function readFirst(paths: string[], what: string): Promise<ArrayBuffer> {
  for (const p of paths) {
    try {
      const s = await stat(p);
      if (!s.isFile() || s.size > MAX_BYTES) continue;
      const buf = await readFile(p);
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
    } catch {
      /* try next */
    }
  }
  throw new Error(`${what} was not found. Reinstall @devblocks/renderer-svg.`);
}

/** Node adapter: reads bundled font files from disk. Never touches system fonts or the network. */
export const nodeFontLoader: FontLoader = (font) =>
  readFirst(fontCandidates(font.pkg, font.file), font.file);

/** Node adapter for Satori's layout.wasm: the package's dist copy, next to a bundle, then the satori package. */
export const nodeLayoutLoader: LayoutLoader = () => {
  const dir = here();
  const paths = dir ? [path.join(dir, "..", "layout.wasm"), path.join(dir, "layout.wasm")] : [];
  try {
    paths.push(createRequire(import.meta.url).resolve("satori/layout.wasm"));
  } catch {
    /* not installed */
  }
  return readFirst(paths, "layout.wasm");
};

/** Call once before rendering in Node: bundled fonts and the layout engine, both from disk. */
export function registerNodeAssets() {
  setFontLoader(nodeFontLoader);
  setLayoutLoader(nodeLayoutLoader);
}
/** Legacy aliases kept for backwards compatibility; prefer `registerNodeAssets`. */
export const useNodeAssets = registerNodeAssets;
export const useNodeFonts = registerNodeAssets;

/** A font loader for local files you supply (for example a CJK font for registerFontPack). Paths only, no URLs. */
export function localFontLoader(files: Readonly<Record<string, string>>): FontLoader {
  return (font) => {
    const p = Object.hasOwn(files, font.file) ? files[font.file] : undefined;
    if (!p) return Promise.reject(new Error(`No local path configured for ${font.file}`));
    return readFirst([path.resolve(p)], font.file);
  };
}
