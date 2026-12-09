#!/usr/bin/env node
/**
 * Builds the publishable packages in dependency order: core → registry → renderer-svg → react, plus independent github provider.
 * Each package compiles on its own with tsc against the *built* declarations of the packages it depends on,
 * so a package never reaches into another package's sources. The CLI is bundled separately (build:cli).
 *
 *   node scripts/build-packages.mjs            # all
 *   node scripts/build-packages.mjs core react # some (dependencies must already be built)
 */
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const tsc = path.join(root, "node_modules", "typescript", "bin", "tsc");
const ORDER = ["core", "github", "registry", "renderer-svg", "react"];
const wanted = process.argv.slice(2);
const list = wanted.length ? ORDER.filter((p) => wanted.includes(p)) : ORDER;

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

/** Declarations keep the source's `.ts` specifiers; rewrite them to the emitted `.js` files. */
async function fixDeclarations(dist) {
  for (const f of await walk(dist)) {
    if (!f.endsWith(".d.ts")) continue;
    const s = await readFile(f, "utf8");
    const t = s.replace(/(from\s+["']|import\(["'])(\.{1,2}\/[^"']+?)\.tsx?(["'])/g, "$1$2.js$3");
    if (t !== s) await writeFile(f, t);
  }
}

async function copyAssets(pkg, dist) {
  const req = createRequire(path.join(root, "package.json"));
  if (pkg === "renderer-svg") {
    const { BUNDLED_FONT_FILES } = await import(
      pathToFileURL(path.join(dist, "engine", "font-manager.js")).href
    );
    await mkdir(path.join(dist, "fonts"), { recursive: true });
    for (const f of BUNDLED_FONT_FILES)
      await copyFile(req.resolve(`${f.pkg}/files/${f.file}`), path.join(dist, "fonts", f.file));
    await copyFile(req.resolve("satori/layout.wasm"), path.join(dist, "layout.wasm"));
  }
  if (pkg === "react")
    await copyFile(
      path.join(root, "packages", "react", "src", "styles.css"),
      path.join(dist, "styles.css"),
    );
}

for (const pkg of list) {
  const dir = path.join(root, "packages", pkg);
  const dist = path.join(dir, "dist");
  await rm(dist, { recursive: true, force: true });
  execFileSync(process.execPath, [tsc, "-p", path.join(dir, "tsconfig.build.json")], {
    stdio: "inherit",
    cwd: dir,
  });
  await fixDeclarations(dist);
  await copyAssets(pkg, dist);
  console.log(`built @devblocks/${pkg}`);
}
