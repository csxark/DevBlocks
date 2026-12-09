import path from "node:path";

/**
 * Resolves @devblocks/* to package sources during development, tests and the web build, so the app
 * always runs the current package code. Published packages resolve through their package.json exports.
 */
const root = path.resolve(import.meta.dirname, "..");
const p = (rel: string) => path.join(root, "packages", rel);

export const workspaceAliases = [
  { find: /^@devblocks\/core$/, replacement: p("core/src/index.ts") },
  { find: /^@devblocks\/github$/, replacement: p("github/src/index.ts") },
  { find: /^@devblocks\/registry$/, replacement: p("registry/src/index.ts") },
  { find: /^@devblocks\/renderer-svg$/, replacement: p("renderer-svg/src/index.ts") },
  {
    find: /^@devblocks\/renderer-svg\/browser$/,
    replacement: p("renderer-svg/src/browser/index.ts"),
  },
  { find: /^@devblocks\/renderer-svg\/node$/, replacement: p("renderer-svg/src/node/index.ts") },
  { find: /^@devblocks\/renderer-svg\/data-url$/, replacement: p("renderer-svg/src/data-url.ts") },
  { find: /^@devblocks\/react$/, replacement: p("react/src/index.ts") },
  { find: /^@devblocks\/react\/styles\.css$/, replacement: p("react/src/styles.css") },
];
