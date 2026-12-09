// @vitest-environment node
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { validateManifestJson } from "@devblocks/registry";
import {
  MAX_READ_BYTES,
  readSmallText,
  resolveInside,
  UnsafePathError,
  writeText,
} from "../src/fs-safe.ts";

const tempDirs: string[] = [];

async function makeTempDir(prefix = "devblocks-fs-"): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

describe("fs-safe security controls", () => {
  it("blocks path traversal and absolute escapes in resolveInside and writeText", async () => {
    const root = await makeTempDir();
    const outside = await makeTempDir("devblocks-outside-");

    await expect(resolveInside(root, "../escape.json")).rejects.toThrow(UnsafePathError);
    await expect(resolveInside(root, "sub/../../escape.json")).rejects.toThrow(UnsafePathError);
    await expect(resolveInside(root, path.join(outside, "abs.json"))).rejects.toThrow(
      UnsafePathError,
    );
    await expect(resolveInside(root, "/etc/passwd")).rejects.toThrow(UnsafePathError);
    await expect(resolveInside(root, "bad\0name.json")).rejects.toThrow(UnsafePathError);
    await expect(resolveInside(root, "   ")).rejects.toThrow(UnsafePathError);

    await expect(
      writeText(path.join(outside, "escape.json"), "{}", MAX_READ_BYTES, { root }),
    ).rejects.toThrow(UnsafePathError);
    await expect(writeText("relative/path.json", "{}", MAX_READ_BYTES)).rejects.toThrow(
      UnsafePathError,
    );
  });

  it("performs atomic writes, enforces size/extension/schema validation, and cleans up temp files", async () => {
    const root = await makeTempDir();
    const target = await resolveInside(root, ".devblocks/community/sample.manifest.json");

    await writeText(target, '{"ok":1}\n', MAX_READ_BYTES, {
      root,
      allowedExtensions: [".manifest.json"],
    });
    expect(await readSmallText(target)).toBe('{"ok":1}\n');

    // Oversized content fails without overwriting existing file or leaving temp files
    await expect(
      writeText(target, "x".repeat(256), 64, {
        root,
        allowedExtensions: [".manifest.json"],
      }),
    ).rejects.toThrow(UnsafePathError);
    expect(await readSmallText(target)).toBe('{"ok":1}\n');

    // Disallowed extension fails before write
    await expect(
      writeText(await resolveInside(root, ".devblocks/community/bad.exe"), "nope", 64, {
        root,
        allowedExtensions: [".manifest.json"],
      }),
    ).rejects.toThrow(UnsafePathError);

    // Invalid manifest rejected before writing any temp file
    await expect(
      writeText(target, '{"id":"evil","js":"alert(1)"}', MAX_READ_BYTES, {
        root,
        allowedExtensions: [".manifest.json"],
        validate: (raw) => {
          const check = validateManifestJson(raw);
          if (!check.valid) throw new UnsafePathError("Invalid registry manifest.");
        },
      }),
    ).rejects.toThrow(UnsafePathError);
    expect(await readSmallText(target)).toBe('{"ok":1}\n');

    // Oversized write fails before creating nested directory or temp artifacts
    await expect(
      writeText(
        path.join(root, ".devblocks", "community", "dir-target.manifest.json"),
        "x".repeat(32),
        10,
        {
          root,
          allowedExtensions: [".manifest.json"],
        },
      ),
    ).rejects.toThrow(UnsafePathError);

    // Even if predictable `${target}.${pid}.tmp` exists as a foreign file, CSPRNG tmp naming succeeds without collision
    const predictableTmp = `${target}.${process.pid}.tmp`;
    await writeFile(predictableTmp, "sentinel", "utf8");
    await writeText(target, '{"ok":2}\n', MAX_READ_BYTES, { root });
    expect(await readFile(target, "utf8")).toBe('{"ok":2}\n');
    expect(await readFile(predictableTmp, "utf8")).toBe("sentinel");
    await rm(predictableTmp);

    const remaining = await readdir(path.dirname(target));
    expect(remaining.filter((n) => n.endsWith(".tmp"))).toEqual([]);
  });

  it("cleans up temporary files if atomic rename fails on a non-file destination", async () => {
    const root = await makeTempDir();
    const dirCollision = path.join(root, "colliding-dir");
    await mkdir(dirCollision);

    await expect(writeText(dirCollision, "hello", 1024, { root })).rejects.toThrow(UnsafePathError);
    const entries = await readdir(root);
    expect(entries.filter((n) => n.endsWith(".tmp"))).toEqual([]);
  });

  it("reads regular files safely via single handle and rejects missing/directory/oversized paths", async () => {
    const root = await makeTempDir();
    const file = path.join(root, "ok.txt");
    await writeFile(file, "hello world", "utf8");

    expect(await readSmallText(file, 1024)).toBe("hello world");
    expect(await readSmallText(path.join(root, "missing.txt"))).toBeNull();

    const sub = path.join(root, "subdir");
    await mkdir(sub);
    await expect(readSmallText(sub)).rejects.toThrow(UnsafePathError);

    const huge = path.join(root, "huge.txt");
    await writeFile(huge, "a".repeat(200), "utf8");
    await expect(readSmallText(huge, 100)).rejects.toThrow(UnsafePathError);

    // Concurrent atomic replacement never yields partial/torn reads and error messages never leak root paths
    await writeText(file, JSON.stringify({ step: 0 }), MAX_READ_BYTES, { root });
    await Promise.all([
      ...Array.from({ length: 10 }, (_, idx) =>
        writeText(file, JSON.stringify({ step: idx + 1 }), MAX_READ_BYTES, { root }),
      ),
      ...Array.from({ length: 10 }, async () => {
        const content = await readSmallText(file, MAX_READ_BYTES);
        expect(content).not.toBeNull();
        expect(() => JSON.parse(content!)).not.toThrow();
      }),
    ]);

    try {
      await resolveInside(root, "../secret.json");
      expect.unreachable();
    } catch (err) {
      expect((err as Error).message).not.toContain(root);
    }
  });

  it("refuses symlink destinations and symlink reads", async ({ skip }) => {
    const root = await makeTempDir();
    const outside = await makeTempDir("devblocks-sym-out-");
    const realFile = path.join(outside, "target.txt");
    await writeFile(realFile, "secret", "utf8");

    const linkedFile = path.join(root, "link.txt");
    const linkedDir = path.join(root, "linked-dir");
    try {
      await symlink(realFile, linkedFile);
      await symlink(outside, linkedDir);
    } catch (e) {
      if ((e as NodeJS.ErrnoException)?.code === "EPERM") {
        skip("Creating symlinks is not permitted for this Windows account.");
      }
      throw e;
    }

    await expect(readSmallText(linkedFile)).rejects.toThrow(UnsafePathError);
    await expect(writeText(linkedFile, "overwrite", 1024, { root })).rejects.toThrow(
      UnsafePathError,
    );
    await expect(
      writeText(path.join(linkedDir, "nested.json"), "{}", 1024, { root }),
    ).rejects.toThrow(UnsafePathError);
    expect(await readFile(realFile, "utf8")).toBe("secret");
  });
});
