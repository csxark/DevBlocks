import { lstat, mkdir, readFile, realpath, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export class UnsafePathError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafePathError";
  }
}

/** Largest file the CLI will read (config, profile, README). */
export const MAX_READ_BYTES = 1_000_000;
/** Largest SVG the CLI will write. */
export const MAX_SVG_BYTES = 2_000_000;

const isInside = (root: string, p: string) => {
  const rel = path.relative(root, p);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
};

/**
 * Resolves a user-supplied relative path inside the project root. Rejects absolute paths, `..` escapes,
 * NUL bytes and symlinks (on any existing ancestor) that point outside the root. Works with / and \ on every OS.
 */
export async function resolveInside(root: string, rel: string, label = "Path"): Promise<string> {
  if (typeof rel !== "string" || rel.trim() === "") throw new UnsafePathError(`${label} is empty.`);
  if (rel.includes("\0")) throw new UnsafePathError(`${label} contains a NUL byte.`);
  const normalized = rel.replace(/\\/g, "/");
  if (path.isAbsolute(rel) || path.posix.isAbsolute(normalized) || /^[a-zA-Z]:/.test(normalized)) {
    throw new UnsafePathError(`${label} “${rel}” must be relative to the project folder.`);
  }
  const realRoot = await realpath(root);
  const target = path.resolve(realRoot, ...normalized.split("/"));
  if (!isInside(realRoot, target))
    throw new UnsafePathError(`${label} “${rel}” points outside the project folder.`);
  // Walk up to the nearest existing ancestor and make sure its real location is still inside the root.
  let probe = target;
  for (;;) {
    try {
      const real = await realpath(probe);
      if (!isInside(realRoot, real))
        throw new UnsafePathError(
          `${label} “${rel}” goes through a symlink that leaves the project folder.`,
        );
      break;
    } catch (e) {
      if (e instanceof UnsafePathError) throw e;
      const parent = path.dirname(probe);
      if (parent === probe) break;
      probe = parent;
    }
  }
  return target;
}

export async function exists(p: string): Promise<boolean> {
  try {
    await lstat(p);
    return true;
  } catch {
    return false;
  }
}

/** Reads a small text file; refuses symlinks and oversized files. Returns null when missing. */
export async function readSmallText(p: string, max = MAX_READ_BYTES): Promise<string | null> {
  let s;
  try {
    s = await lstat(p);
  } catch {
    return null;
  }
  if (s.isSymbolicLink())
    throw new UnsafePathError(`${path.basename(p)} is a symlink; DevBlocks will not follow it.`);
  if (!s.isFile()) throw new UnsafePathError(`${path.basename(p)} is not a regular file.`);
  if (s.size > max)
    throw new UnsafePathError(`${path.basename(p)} is larger than ${Math.round(max / 1000)} KB.`);
  return readFile(p, "utf8");
}

/** Writes atomically (temp file + rename) and never writes through a symlink. */
export async function writeText(
  p: string,
  content: string,
  max = MAX_READ_BYTES * 2,
): Promise<void> {
  if (Buffer.byteLength(content) > max)
    throw new UnsafePathError(
      `${path.basename(p)} would be larger than ${Math.round(max / 1000)} KB.`,
    );
  try {
    if ((await lstat(p)).isSymbolicLink())
      throw new UnsafePathError(
        `${path.basename(p)} is a symlink; DevBlocks will not write through it.`,
      );
  } catch (e) {
    if (e instanceof UnsafePathError) throw e;
  }
  await mkdir(path.dirname(p), { recursive: true });
  const tmp = `${p}.${process.pid}.tmp`;
  await writeFile(tmp, content, "utf8");
  await rename(tmp, p);
}

/** Project-relative path with forward slashes, for messages and Markdown. */
export const toPosixRel = (root: string, p: string) =>
  path.relative(root, p).split(path.sep).join("/");
