import { constants } from "node:fs";
import { type FileHandle, lstat, open, realpath } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFontLoader, type FontLoader } from "../engine/font-manager.ts";
import { setLayoutLoader, type LayoutLoader } from "../engine/layout-wasm.ts";

/** Largest asset accepted; the bundled woff files are ~10–100 KB, layout.wasm ~520 KB. */
const MAX_BYTES = 4_000_000;
const NOFOLLOW = constants.O_NOFOLLOW ?? 0;

interface CandidatePath {
  path: string;
  baseDir?: string | undefined;
}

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
function fontCandidates(pkg: string, file: string): CandidatePath[] {
  const out: CandidatePath[] = [];
  const dir = here();
  if (dir) {
    const pkgFontsDir = path.join(dir, "..", "fonts");
    const bundleFontsDir = path.join(dir, "fonts");
    out.push(
      { path: path.join(pkgFontsDir, file), baseDir: pkgFontsDir },
      { path: path.join(bundleFontsDir, file), baseDir: bundleFontsDir },
    );
  }
  try {
    const resolved = createRequire(import.meta.url).resolve(`${pkg}/files/${file}`);
    out.push({ path: resolved, baseDir: path.dirname(resolved) });
  } catch {
    /* not installed */
  }
  return out;
}

function isInsideDir(base: string, target: string): boolean {
  const rel = path.relative(base, target);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

async function readCandidate(
  candidate: CandidatePath,
  maxBytes: number,
): Promise<ArrayBuffer | null> {
  const targetPath = path.resolve(candidate.path);
  let realBase: string | undefined;
  if (candidate.baseDir) {
    try {
      realBase = await realpath(candidate.baseDir);
    } catch {
      return null;
    }
    if (!isInsideDir(realBase, targetPath)) return null;
  }

  let handle: FileHandle | undefined;
  try {
    handle = await open(targetPath, constants.O_RDONLY | NOFOLLOW);
  } catch {
    return null;
  }

  try {
    if (NOFOLLOW === 0) {
      const ls = await lstat(targetPath);
      if (ls.isSymbolicLink()) return null;
    }
    if (realBase) {
      const realTarget = await realpath(targetPath);
      if (!isInsideDir(realBase, realTarget)) return null;
    }
    const s = await handle.stat();
    if (!s.isFile() || s.size > maxBytes) return null;

    const chunks: Buffer[] = [];
    let total = 0;
    const buf = Buffer.allocUnsafe(Math.min(65536, Math.max(1024, maxBytes + 1)));
    for (;;) {
      const remaining = maxBytes + 1 - total;
      const { bytesRead } = await handle.read(buf, 0, Math.min(buf.length, remaining), null);
      if (bytesRead === 0) break;
      total += bytesRead;
      if (total > maxBytes) return null;
      chunks.push(Buffer.from(buf.subarray(0, bytesRead)));
    }
    const combined = Buffer.concat(chunks, total);
    return combined.buffer.slice(
      combined.byteOffset,
      combined.byteOffset + combined.byteLength,
    ) as ArrayBuffer;
  } catch {
    return null;
  } finally {
    await handle.close();
  }
}

async function readFirst(candidates: CandidatePath[], what: string): Promise<ArrayBuffer> {
  for (const candidate of candidates) {
    const buf = await readCandidate(candidate, MAX_BYTES);
    if (buf !== null) return buf;
  }
  throw new Error(`${what} was not found. Reinstall @devblocks/renderer-svg.`);
}

/** Node adapter: reads bundled font files from disk. Never touches system fonts or the network. */
export const nodeFontLoader: FontLoader = (font) =>
  readFirst(fontCandidates(font.pkg, font.file), font.file);

/** Node adapter for Satori's layout.wasm: the package's dist copy, next to a bundle, then the satori package. */
export const nodeLayoutLoader: LayoutLoader = () => {
  const dir = here();
  const candidates: CandidatePath[] = dir
    ? [
        { path: path.join(dir, "..", "layout.wasm"), baseDir: path.join(dir, "..") },
        { path: path.join(dir, "layout.wasm"), baseDir: dir },
      ]
    : [];
  try {
    const resolved = createRequire(import.meta.url).resolve("satori/layout.wasm");
    candidates.push({ path: resolved, baseDir: path.dirname(resolved) });
  } catch {
    /* not installed */
  }
  return readFirst(candidates, "layout.wasm");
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
    const resolved = path.resolve(p);
    return readFirst([{ path: resolved, baseDir: path.dirname(resolved) }], font.file);
  };
}
