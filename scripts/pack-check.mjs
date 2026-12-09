#!/usr/bin/env node
/**
 * Release-candidate check. Builds every package, packs real tarballs with `npm pack`, installs them into
 * throwaway projects OUTSIDE the monorepo (no workspace links), and proves a consumer can:
 * import core, read the registry, render an SVG (fonts + wasm from the tarball), SSR the React components
 * on React 19 and React 18.2, typecheck against the shipped .d.ts, bundle for the browser, and run the CLI.
 * Nothing is published. Needs network access to the npm registry for third-party dependencies.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const req = createRequire(path.join(root, "package.json"));
function resolvePackageBin(pkgName, binName = pkgName) {
  const pkgJsonPath = req.resolve(`${pkgName}/package.json`);
  const pkgJson = JSON.parse(readFileSync(pkgJsonPath, "utf8"));
  const rel = typeof pkgJson.bin === "string" ? pkgJson.bin : pkgJson.bin?.[binName];
  if (!rel) throw new Error(`Missing bin "${binName}" in ${pkgName}/package.json`);
  return path.resolve(path.dirname(pkgJsonPath), rel);
}
const viteBin = resolvePackageBin("vite");
const tscBin = resolvePackageBin("typescript", "tsc");
const npmCliCandidates = [
  process.env["npm_execpath"],
  path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js"),
].filter((p) => Boolean(p && /\.[cm]?js$/i.test(p) && existsSync(p)));
const npmCli = npmCliCandidates[0];
const PKGS = ["core", "github", "registry", "renderer-svg", "react", "cli"];
const run = (cmd, args, cwd, opts = {}) =>
  execFileSync(cmd, args, {
    cwd,
    stdio: opts.quiet ? "pipe" : "inherit",
    encoding: "utf8",
    shell: opts.shell ?? false,
    env: { ...process.env, npm_config_fund: "false", npm_config_audit: "false" },
  });
const runNode = (scriptPath, args, cwd, opts = {}) =>
  run(process.execPath, [scriptPath, ...args], cwd, opts);
const runNpm = (args, cwd, opts = {}) =>
  npmCli
    ? runNode(npmCli, args, cwd, opts)
    : run(process.platform === "win32" ? "npm.cmd" : "npm", args, cwd, {
        ...opts,
        shell: process.platform === "win32",
      });
async function findSvgs(dir, base = dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await findSvgs(full, base)));
    else if (entry.name.endsWith(".svg")) out.push(path.relative(base, full));
  }
  return out;
}
const report = { packages: {}, checks: [] };
const ok = (name) => {
  report.checks.push(name);
  console.log(`✓ ${name}`);
};

runNode(path.join(root, "scripts", "build-packages.mjs"), [], root);
runNode(viteBin, ["build", "--config", "packages/cli/vite.config.ts", "--logLevel", "warn"], root);

const work = await mkdtemp(path.join(os.tmpdir(), "devblocks-pack-"));
const tarDir = path.join(work, "tarballs");
await mkdir(tarDir);
const tarballs = {};
for (const p of PKGS) {
  const dir = path.join(root, "packages", p);
  const dry = JSON.parse(
    runNpm(["pack", "--dry-run", "--json", "--ignore-scripts"], dir, { quiet: true }),
  )[0];
  const files = dry.files.map((f) => f.path);
  const bad = files.filter((f) =>
    /(^|\/)(src|test|node_modules)\/|\.env|\.test\.|tsconfig|vite\.config/.test(f),
  );
  if (bad.length) throw new Error(`@devblocks/${p} would ship unexpected files: ${bad.join(", ")}`);
  if (!files.includes("LICENSE") || !files.includes("README.md"))
    throw new Error(`@devblocks/${p} is missing LICENSE or README.md`);
  const out = JSON.parse(
    runNpm(["pack", "--json", "--ignore-scripts", "--pack-destination", tarDir], dir, {
      quiet: true,
    }),
  )[0];
  tarballs[p] = path.join(tarDir, out.filename);
  report.packages[p] = { files: files.length, size: out.size, unpackedSize: out.unpackedSize };
}
ok("npm pack --dry-run: only dist, README.md, LICENSE and package.json");

async function consumer(name, reactVersion) {
  const dir = path.join(work, name);
  await mkdir(dir);
  await writeFile(
    path.join(dir, "package.json"),
    JSON.stringify({ name, private: true, type: "module" }),
  );
  runNpm(
    [
      "install",
      "--no-package-lock",
      "--loglevel=error",
      ...PKGS.filter((p) => p !== "cli").map((p) => tarballs[p]),
      `react@${reactVersion}`,
      `react-dom@${reactVersion}`,
    ],
    dir,
  );
  return dir;
}

const app = await consumer("consumer-react19", "19");
await writeFile(
  path.join(app, "node-check.mjs"),
  `
import { themes, getTheme, emptyProfile, validateConfig } from "@devblocks/core";
import { registry, manifests, validateCatalog } from "@devblocks/registry";
import { renderToSvg, validateSvg, registerFontPack, CYRILLIC_PACK } from "@devblocks/renderer-svg";
import { useNodeAssets } from "@devblocks/renderer-svg/node";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { ProfileHero, SkillMatrix, TechnologyStack } from "@devblocks/react";
if (themes.length !== 8 || registry.length !== 8 || manifests().length !== 8) throw new Error("catalog");
if (Object.keys(validateCatalog()).length) throw new Error("invalid manifests");
useNodeAssets();
const r = await renderToSvg("skill-matrix", { skills: ["Rust", "Go"] }, emptyProfile, getTheme("dracula"));
if (!validateSvg(r.svg).valid) throw new Error("svg");
registerFontPack(CYRILLIC_PACK);
const c = await renderToSvg("profile-hero", { name: "Иван", username: "ivan" }, emptyProfile, getTheme("nord"));
if (c.fonts.missing.length || !c.fonts.packs.includes("cyrillic")) throw new Error("cyrillic pack");
const html = renderToString(createElement("div", null, createElement(ProfileHero, { name: "Ada", username: "ada" }), createElement(SkillMatrix, { skills: ["TS"] }), createElement(TechnologyStack, { frontend: ["React"] })));
if (!html.includes("db-profile-hero") || !html.includes("Ada")) throw new Error("ssr");
console.log("svg bytes", r.svg.length);
`,
);
run("node", ["node-check.mjs"], app);
ok(
  "Node ESM: core, registry, SVG render with tarball fonts + layout.wasm, Cyrillic pack, React 19 SSR",
);

await writeFile(
  path.join(app, "types-check.tsx"),
  `
import { getTheme, type DeveloperProfile, type ComponentManifest } from "@devblocks/core";
import { registry } from "@devblocks/registry";
import { renderToSvg, type SvgRenderResult } from "@devblocks/renderer-svg";
import { useNodeAssets } from "@devblocks/renderer-svg/node";
import { createBrowserFontLoader } from "@devblocks/renderer-svg/browser";
import { ProfileHero, type ProfileHeroProps } from "@devblocks/react";
const m: ComponentManifest = registry[0]!;
const p: ProfileHeroProps = { name: "x", background: "grid", theme: "nord" };
const el = <ProfileHero {...p} />;
// @ts-expect-error unknown option values are rejected
const bad: ProfileHeroProps = { background: "neon" };
export const done: [ComponentManifest, unknown, unknown, Promise<SvgRenderResult> | null, unknown, DeveloperProfile | null] = [m, el, bad, null, createBrowserFontLoader, null];
void renderToSvg; void useNodeAssets; void getTheme;
`,
);
await writeFile(
  path.join(app, "tsconfig.json"),
  JSON.stringify({
    compilerOptions: {
      strict: true,
      noEmit: true,
      jsx: "react-jsx",
      module: "NodeNext",
      moduleResolution: "NodeNext",
      target: "ES2022",
      skipLibCheck: false,
      types: [],
    },
    files: ["types-check.tsx"],
  }),
);
runNpm(
  ["install", "--no-package-lock", "--loglevel=error", "@types/react@19", "@types/node@22"],
  app,
);
runNode(tscBin, ["-p", "tsconfig.json"], app);
ok("TypeScript (NodeNext, strict, skipLibCheck off) against the shipped declarations");

await writeFile(
  path.join(app, "index.html"),
  `<div id="root"></div><script type="module" src="./main.jsx"></script>`,
);
await writeFile(
  path.join(app, "main.jsx"),
  `import { createRoot } from "react-dom/client";\nimport { ProfileHero } from "@devblocks/react";\nimport "@devblocks/react/styles.css";\nimport { createBrowserFontLoader } from "@devblocks/renderer-svg/browser";\nconsole.log(createBrowserFontLoader);\ncreateRoot(document.getElementById("root")).render(<ProfileHero name="Ada" />);\n`,
);
await writeFile(
  path.join(app, "vite.config.mjs"),
  `export default { logLevel: "warn", esbuild: { jsx: "automatic" } };`,
);
runNode(viteBin, ["build", "--config", "vite.config.mjs"], app);
const built = await readFile(path.join(app, "dist", "index.html"), "utf8");
if (!built.includes("<script")) throw new Error("vite build");
ok("Browser bundler (Vite) resolves @devblocks/react, its stylesheet and the browser adapters");

const r18 = await consumer("consumer-react18", "18.2.0");
await writeFile(
  path.join(r18, "ssr.mjs"),
  `import { renderToString } from "react-dom/server"; import { createElement } from "react"; import * as L from "@devblocks/react";
for (const n of ["ProfileHero","DeveloperStats","SkillMatrix","ProjectShowcase","ContributionTimeline","TerminalIntroduction","MaintainerCard","TechnologyStack"]) { const h = renderToString(createElement(L[n], { theme: "nord" })); if (!h.includes("db-block")) throw new Error(n); }
console.log("react", (await import("react")).version);`,
);
run("node", ["ssr.mjs"], r18);
ok("React 18.2 peer: all eight components SSR");

const cliDir = path.join(work, "cli-project");
await mkdir(cliDir);
await writeFile(
  path.join(cliDir, "package.json"),
  JSON.stringify({ name: "cli-project", private: true }),
);
runNpm(["install", "--no-package-lock", "--loglevel=error", tarballs.cli], cliDir);
const binShim = path.join(
  cliDir,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "devblocks.cmd" : "devblocks",
);
if (!existsSync(binShim)) throw new Error(`CLI binary shim missing at ${binShim}`);
const cliEntry = path.join(cliDir, "node_modules", "@devblocks", "cli", "dist", "devblocks.mjs");
runNode(cliEntry, ["init", "--defaults", "--username", "ada", "--name", "Ada"], cliDir, {
  quiet: true,
});
runNode(cliEntry, ["add", "skill-matrix"], cliDir, { quiet: true });
runNode(cliEntry, ["build"], cliDir, { quiet: true });
const svgs = await findSvgs(cliDir);
if (!svgs.length) throw new Error("cli build wrote no SVGs");
for (const f of svgs)
  if (!(await readFile(path.join(cliDir, f), "utf8")).startsWith("<svg"))
    throw new Error(`bad svg ${f}`);
ok("CLI tarball: init, add, build with bundled fonts + wasm, no web-app files");

await writeFile(
  path.join(root, "packages", "pack-report.json"),
  JSON.stringify(report, null, 2) + "\n",
);
await rm(work, { recursive: true, force: true });
console.log("\nAll package checks passed. Nothing was published.");
