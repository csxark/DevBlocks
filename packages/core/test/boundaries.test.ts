// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Package boundary rules. A published package may only import its own files, the @devblocks packages
 * the dependency graph allows, and the npm packages its package.json declares.
 */
const root = path.resolve(__dirname, "../../..");
const GRAPH: Record<string, string[]> = {
  core: [],
  github: ["@devblocks/core"],
  registry: ["@devblocks/core"],
  "renderer-svg": ["@devblocks/core", "@devblocks/registry"],
  react: ["@devblocks/core", "@devblocks/registry"],
  cli: ["@devblocks/core", "@devblocks/registry", "@devblocks/renderer-svg", "@devblocks/github"],
};
/** Node built-ins are allowed only in Node adapters and the CLI. */
const NODE_OK = (pkg: string, rel: string) =>
  pkg === "cli" || (pkg === "renderer-svg" && rel.startsWith("node/"));

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = path.join(d, n);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });

function specifiers(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/^\s*(?:import|export)\s[^;]*?\sfrom\s+["']([^"']+)["']/gm))
    out.push(m[1]!);
  for (const m of src.matchAll(/^\s*import\s+["']([^"']+)["']/gm)) out.push(m[1]!);
  for (const m of src.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g)) out.push(m[1]!);
  return out;
}

const pkgName = (spec: string) =>
  spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]!;

describe("package boundaries", () => {
  for (const pkg of Object.keys(GRAPH)) {
    const dir = path.join(root, "packages", pkg);
    const manifest = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8")) as Record<
      string,
      Record<string, string> | undefined
    >;
    const declared = new Set([
      ...Object.keys(manifest["dependencies"] ?? {}),
      ...Object.keys(manifest["peerDependencies"] ?? {}),
      ...(pkg === "cli" ? Object.keys(manifest["devDependencies"] ?? {}) : []),
    ]);

    it(`@devblocks/${pkg} imports only allowed modules`, () => {
      const problems: string[] = [];
      for (const file of walk(path.join(dir, "src"))) {
        const rel = path.relative(path.join(dir, "src"), file).replace(/\\/g, "/");
        for (const spec of specifiers(readFileSync(file, "utf8"))) {
          if (spec.startsWith("@/")) {
            problems.push(`${rel}: imports the web app (${spec})`);
            continue;
          }
          if (spec.startsWith(".")) {
            const target = path.resolve(path.dirname(file), spec);
            if (!target.startsWith(path.join(dir, "src") + path.sep))
              problems.push(`${rel}: relative import escapes the package (${spec})`);
            continue;
          }
          if (spec.startsWith("node:")) {
            if (!NODE_OK(pkg, rel))
              problems.push(`${rel}: Node built-in outside a Node adapter (${spec})`);
            continue;
          }
          const name = pkgName(spec);
          if (name.startsWith("@devblocks/")) {
            if (!GRAPH[pkg]!.includes(name))
              problems.push(`${rel}: ${name} is not allowed for @devblocks/${pkg}`);
            if (!declared.has(name))
              problems.push(`${rel}: ${name} is not declared in package.json`);
            continue;
          }
          if (pkg === "cli" && ["commander", "picocolors", "zod"].includes(name)) continue; // bundled into the single CLI file
          if (!declared.has(name)) problems.push(`${rel}: ${name} is not declared in package.json`);
        }
      }
      expect(problems).toEqual([]);
    });
  }

  it("the dependency graph has no cycles", () => {
    const seen = new Set<string>(),
      stack = new Set<string>();
    const visit = (p: string): boolean => {
      if (stack.has(p)) return false;
      if (seen.has(p)) return true;
      seen.add(p);
      stack.add(p);
      const ok = (GRAPH[p] ?? []).every((d) => visit(d.replace("@devblocks/", "")));
      stack.delete(p);
      return ok;
    };
    expect(Object.keys(GRAPH).every(visit)).toBe(true);
  });

  it("core and registry use no browser or Node globals", () => {
    for (const pkg of ["core", "registry"]) {
      for (const file of walk(path.join(root, "packages", pkg, "src"))) {
        const src = readFileSync(file, "utf8");
        expect(src, file).not.toMatch(
          /\b(window|document|localStorage|sessionStorage|navigator|process)\./,
        );
      }
    }
  });

  it("no package source forwards to the web app's src directory", () => {
    for (const pkg of Object.keys(GRAPH)) {
      for (const file of walk(path.join(root, "packages", pkg, "src"))) {
        expect(readFileSync(file, "utf8"), file).not.toMatch(/["'](\.\.\/)+src\/|["']@\/[a-z]/);
      }
    }
  });
});
