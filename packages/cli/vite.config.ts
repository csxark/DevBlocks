import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { BUNDLED_FONT_FILES } from "../renderer-svg/src/engine/font-manager.ts";
import { workspaceAliases } from "../../scripts/workspace-aliases.ts";

const root = path.resolve(__dirname, "../..");
const out = path.resolve(__dirname, "dist");

/** Copies the bundled woff files next to the CLI so it can render without the web app's node_modules layout. */
const copyFonts = (): Plugin => ({
  name: "devblocks-copy-fonts",
  async closeBundle() {
    const req = createRequire(path.join(root, "package.json"));
    await mkdir(path.join(out, "fonts"), { recursive: true });
    for (const f of BUNDLED_FONT_FILES)
      await copyFile(req.resolve(`${f.pkg}/files/${f.file}`), path.join(out, "fonts", f.file));
    await copyFile(req.resolve("satori/layout.wasm"), path.join(out, "layout.wasm"));
  },
});

/** Node build of the CLI: one self-contained file (deps bundled) built from the workspace packages (core, registry, renderer-svg). */
export default defineConfig({
  root,
  publicDir: false,
  plugins: [react(), copyFonts()],
  resolve: { alias: workspaceAliases },
  ssr: { noExternal: true, target: "node" },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    ssr: path.resolve(__dirname, "src/bin.ts"),
    outDir: out,
    emptyOutDir: true,
    target: "node20",
    minify: false,
    rollupOptions: { output: { entryFileNames: "devblocks.mjs", banner: "#!/usr/bin/env node" } },
  },
});
