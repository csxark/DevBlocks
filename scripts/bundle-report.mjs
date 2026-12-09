#!/usr/bin/env node
/** Prints raw / gzip / brotli sizes for the web build's main assets and the package outputs. Run after `npm run build` and `npm run pack:check`. */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { brotliCompressSync, gzipSync, constants } from "node:zlib";

const root = path.resolve(import.meta.dirname, "..");
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const measure = (buf) => [
  buf.length,
  gzipSync(buf, { level: 9 }).length,
  brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
];
const walk = (d) =>
  readdirSync(d).flatMap((n) => {
    const p = path.join(d, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const row = (label, files) => {
  const t = files
    .map((f) => measure(readFileSync(f)))
    .reduce((a, b) => a.map((x, i) => x + b[i]), [0, 0, 0]);
  console.log(
    `${label.padEnd(34)} ${kb(t[0]).padStart(10)} ${kb(t[1]).padStart(10)} ${kb(t[2]).padStart(10)}`,
  );
};

console.log(
  `${"asset".padEnd(34)} ${"raw".padStart(10)} ${"gzip".padStart(10)} ${"brotli".padStart(10)}`,
);
const client = walk(path.join(root, "dist", "client"));
const js = client.filter((f) => f.endsWith(".js"));
const worker = js.filter((f) => /svg-worker/.test(f));
const satoriChunks = js.filter(
  (f) => !worker.includes(f) && /loadAdditionalAsset/.test(readFileSync(f, "utf8")),
);
const entry = js.filter((f) => /\/index-[^/]*\.js$/.test(f));
row("main entry chunk(s)", entry);
row(
  "all app JS except worker + engine",
  js.filter((f) => !worker.includes(f) && !satoriChunks.includes(f)),
);
row("SVG worker", worker);
row("lazy main-thread engine chunks", satoriChunks);
row(
  "layout.wasm",
  client.filter((f) => f.endsWith(".wasm")),
);
row(
  "font assets (woff)",
  client.filter((f) => f.endsWith(".woff")),
);
for (const p of ["core", "github", "registry", "renderer-svg", "react"]) {
  const d = path.join(root, "packages", p, "dist");
  if (existsSync(d))
    row(
      `@devblocks/${p} dist (JS only)`,
      walk(d).filter((f) => f.endsWith(".js")),
    );
}
const cli = path.join(root, "packages", "cli", "dist", "devblocks.mjs");
if (existsSync(cli)) row("@devblocks/cli bundle", [cli]);
const satoriWorker = worker.filter((f) =>
  readFileSync(f, "utf8").includes("loadAdditionalAsset"),
).length;
console.log(
  `\nSatori copies: worker ${satoriWorker}, other chunks ${satoriChunks.length} (main-thread fallback/export only, lazy-loaded)`,
);
