import { randomBytes } from "node:crypto";
import { constants } from "node:fs";
import { type FileHandle, lstat, mkdir, open, realpath, rename, unlink } from "node:fs/promises";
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

// POSIX O_NOFOLLOW atomically refuses symlinks on open(); undefined/0 on Windows.
const NOFOLLOW = constants.O_NOFOLLOW ?? 0;

export interface WriteTextOptions {
  /** Optional project/workspace root directory that destination writes must stay inside. */
  root?: string | undefined;
  /** Allowed filename extensions (including leading dot) enforced before writing. */
  allowedExtensions?: readonly string[] | undefined;
  /** Schema/structure validator invoked before any temporary file is created. */
  validate?: ((content: string) => void) | undefined;
}

const isInside = (root: string, p: string) => {
  const rel = path.relative(root, p);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
};

function assertSafeAbsolutePath(p: string, label: string): string {
  if (typeof p !== "string" || p.trim() === "") {
    throw new UnsafePathError(`${label} is empty.`);
  }
  if (p.includes("\0")) {
    throw new UnsafePathError(`${label} contains a NUL byte.`);
  }
  const resolved = path.resolve(p);
  if (!path.isAbsolute(p)) {
    throw new UnsafePathError(`${label} must be an absolute resolved path.`);
  }
  return resolved;
}

async function ensureSafeDir(dirPath: string, root?: string): Promise<string> {
  if (!root) {
    await mkdir(dirPath, { recursive: true });
    const st = await lstat(dirPath);
    if (st.isSymbolicLink()) {
      throw new UnsafePathError(
        `${path.basename(dirPath)} is a symlink; DevBlocks will not write through it.`,
      );
    }
    if (!st.isDirectory()) {
      throw new UnsafePathError(`${path.basename(dirPath)} is not a directory.`);
    }
    return dirPath;
  }

  const realRoot = await realpath(root);
  const targetDir = path.resolve(dirPath);
  if (!isInside(realRoot, targetDir)) {
    throw new UnsafePathError(`${path.basename(dirPath)} points outside the project folder.`);
  }
  const rel = path.relative(realRoot, targetDir);
  if (rel !== "") {
    let cur = realRoot;
    for (const seg of rel.split(path.sep)) {
      if (!seg || seg === ".") continue;
      cur = path.join(cur, seg);
      try {
        const st = await lstat(cur);
        if (st.isSymbolicLink()) {
          throw new UnsafePathError(
            `${seg} is a symlink inside the destination path; DevBlocks will not follow it.`,
          );
        }
        if (!st.isDirectory()) {
          throw new UnsafePathError(`${seg} exists and is not a directory.`);
        }
      } catch (e) {
        if ((e as NodeJS.ErrnoException)?.code !== "ENOENT") throw e;
        try {
          await mkdir(cur);
        } catch (mkErr) {
          if ((mkErr as NodeJS.ErrnoException)?.code !== "EEXIST") throw mkErr;
          const st = await lstat(cur);
          if (st.isSymbolicLink() || !st.isDirectory()) {
            throw new UnsafePathError(`${seg} is not a safe directory.`);
          }
        }
      }
    }
  }
  const realDir = await realpath(targetDir);
  if (!isInside(realRoot, realDir)) {
    throw new UnsafePathError(`${path.basename(dirPath)} escapes the project folder via symlink.`);
  }
  return realDir;
}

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

/**
 * Reads a small text file via a single open FileHandle (`O_RDONLY | O_NOFOLLOW` where supported),
 * inspecting the opened handle via `handle.stat()` and reading up to `max` bytes from the same handle
 * so the target cannot swap size or file type between check and read. Returns null when missing.
 * Note: on platforms where `O_NOFOLLOW` is 0 (Windows), a best-effort post-open `lstat` check rejects symlinks.
 */
export async function readSmallText(p: string, max = MAX_READ_BYTES): Promise<string | null> {
  assertSafeAbsolutePath(p, "Read path");
  let handle: FileHandle | undefined;
  try {
    handle = await open(p, constants.O_RDONLY | NOFOLLOW);
  } catch (e) {
    const code = (e as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT" || code === "ENOTDIR") return null;
    if (code === "ELOOP") {
      throw new UnsafePathError(`${path.basename(p)} is a symlink; DevBlocks will not follow it.`);
    }
    if (code === "EISDIR" || code === "EPERM") {
      try {
        const st = await lstat(p);
        if (st.isSymbolicLink()) {
          throw new UnsafePathError(
            `${path.basename(p)} is a symlink; DevBlocks will not follow it.`,
          );
        }
        if (!st.isFile()) {
          throw new UnsafePathError(`${path.basename(p)} is not a regular file.`);
        }
      } catch (inner) {
        if (inner instanceof UnsafePathError) throw inner;
      }
    }
    throw e;
  }

  try {
    if (NOFOLLOW === 0) {
      const ls = await lstat(p);
      if (ls.isSymbolicLink()) {
        throw new UnsafePathError(
          `${path.basename(p)} is a symlink; DevBlocks will not follow it.`,
        );
      }
    }
    const s = await handle.stat();
    if (!s.isFile()) throw new UnsafePathError(`${path.basename(p)} is not a regular file.`);
    if (s.size > max) {
      throw new UnsafePathError(`${path.basename(p)} is larger than ${Math.round(max / 1000)} KB.`);
    }

    const chunks: Buffer[] = [];
    let total = 0;
    const chunk = Buffer.allocUnsafe(Math.min(65536, Math.max(1024, max + 1)));
    for (;;) {
      const remaining = max + 1 - total;
      const { bytesRead } = await handle.read(chunk, 0, Math.min(chunk.length, remaining), null);
      if (bytesRead === 0) break;
      total += bytesRead;
      if (total > max) {
        throw new UnsafePathError(
          `${path.basename(p)} is larger than ${Math.round(max / 1000)} KB.`,
        );
      }
      chunks.push(Buffer.from(chunk.subarray(0, bytesRead)));
    }
    return Buffer.concat(chunks, total).toString("utf8");
  } finally {
    await handle.close();
  }
}

/**
 * Writes text atomically (exclusive CSPRNG temp file + atomic rename) and never writes through symlinks.
 * Callers passing HTTP-derived content (validated community manifests, cached registry indexes, GitHub
 * snapshots) must pass `options.root` and `options.validate` so containment, symlink, size, and schema
 * restrictions are enforced immediately at the write boundary.
 */
export async function writeText(
  p: string,
  content: string,
  max = MAX_READ_BYTES * 2,
  options?: WriteTextOptions,
): Promise<void> {
  const target = assertSafeAbsolutePath(p, "Write path");
  if (typeof content !== "string") {
    throw new UnsafePathError(`Content for ${path.basename(target)} must be a UTF-8 string.`);
  }
  if (Buffer.byteLength(content, "utf8") > max) {
    throw new UnsafePathError(
      `${path.basename(target)} would be larger than ${Math.round(max / 1000)} KB.`,
    );
  }
  if (
    options?.allowedExtensions &&
    !options.allowedExtensions.some((ext) => target.endsWith(ext))
  ) {
    throw new UnsafePathError(
      `${path.basename(target)} does not match an allowed extension (${options.allowedExtensions.join(", ")}).`,
    );
  }
  if (options?.validate) {
    options.validate(content);
  }

  const base = path.basename(target);
  try {
    const st = await lstat(target);
    if (st.isSymbolicLink()) {
      throw new UnsafePathError(`${base} is a symlink; DevBlocks will not write through it.`);
    }
    if (!st.isFile()) {
      throw new UnsafePathError(`${base} is not a regular file.`);
    }
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code !== "ENOENT") throw e;
  }

  const safeDir = await ensureSafeDir(path.dirname(target), options?.root);
  const safeTarget = path.join(safeDir, base);
  if (options?.root) {
    const realRoot = await realpath(options.root);
    if (!isInside(realRoot, safeTarget)) {
      throw new UnsafePathError(`${base} points outside the project folder.`);
    }
  }

  let tmp = "";
  let handle: FileHandle | undefined;
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = path.join(
      safeDir,
      `.${base}.${process.pid}.${randomBytes(12).toString("hex")}.tmp`,
    );
    try {
      handle = await open(
        candidate,
        constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | NOFOLLOW,
        0o600,
      );
      tmp = candidate;
      break;
    } catch (e) {
      if ((e as NodeJS.ErrnoException)?.code === "EEXIST" && attempt < 4) continue;
      throw e;
    }
  }
  if (!handle || !tmp) {
    throw new UnsafePathError(`Could not allocate a unique temporary file for ${base}.`);
  }

  try {
    try {
      const buf = Buffer.from(content, "utf8");
      let offset = 0;
      while (offset < buf.length) {
        const { bytesWritten } = await handle.write(buf, offset, buf.length - offset);
        offset += bytesWritten;
      }
    } finally {
      await handle.close();
    }

    for (let attempt = 0; ; attempt++) {
      try {
        const dst = await lstat(safeTarget);
        if (dst.isSymbolicLink()) {
          throw new UnsafePathError(`${base} is a symlink; DevBlocks will not write through it.`);
        }
        if (!dst.isFile()) {
          throw new UnsafePathError(`${base} is not a regular file.`);
        }
      } catch (e) {
        if ((e as NodeJS.ErrnoException)?.code !== "ENOENT") throw e;
      }
      try {
        await rename(tmp, safeTarget);
        break;
      } catch (e) {
        const code = (e as NodeJS.ErrnoException)?.code;
        if (
          process.platform === "win32" &&
          attempt < 4 &&
          (code === "EPERM" || code === "EBUSY" || code === "EACCES")
        ) {
          await new Promise((r) => setTimeout(r, 10 * (attempt + 1)));
          continue;
        }
        throw e;
      }
    }
  } catch (e) {
    await unlink(tmp).catch(() => undefined);
    throw e;
  }
}

/** Project-relative path with forward slashes, for messages and Markdown. */
export const toPosixRel = (root: string, p: string) =>
  path.relative(root, p).split(path.sep).join("/");
