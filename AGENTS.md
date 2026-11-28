<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## DevBlocks architecture
- Component manifests are plain data in packages/registry/src/manifests (meta, schema, defaults, summary template, `bind.field` from core's closed ProfileField list); React views live in packages/react, SVG renderers in packages/renderer-svg. Why: no executable registry data; every environment reads one spec.
- Package sources live only under packages/<name>/src; allowed edges core←registry←{renderer-svg, react}, cli→core+registry+renderer-svg; the website may use all but cli. Enforced by packages/core/test/boundaries.test.ts. Why: independently publishable packages.
- Inside packages, relative imports carry .ts/.tsx extensions and npm deps must be declared in that package.json. Why: tsc rewriteRelativeImportExtensions emits Node-ESM-valid dist.
- @devblocks/* resolve to package sources via scripts/workspace-aliases.ts (Vite, Vitest, CLI) and tsconfig paths; published exports point at dist built by scripts/build-packages.mjs. Why: dev uses live sources, consumers use built output.
- SVG output comes only from renderers in @devblocks/renderer-svg through renderToSvg and must pass validateSvg. Why: trusted renderers + validation are the security boundary.
- Website UI imports svgDataUrl from @devblocks/renderer-svg/data-url and renders via hooks/use-svg-render → src/renderers/svg-client (worker src/renderers/svg-worker.ts) or dynamic import of src/renderers/svg-engine; never import @devblocks/renderer-svg statically into routes/components. Why: keeps Satori out of SSR and the main bundle.
- The engine gets fonts/wasm only through loaders (/node useNodeAssets, /browser createBrowser*Loader with URLs from src/renderers/svg-assets.ts). Extra scripts come from opt-in font packs; nothing is fetched remotely. Why: deterministic, portable output.
- Live React previews render @devblocks/react (DevBlock, landmark={false} inside buttons/links); static React code comes from core's renderReact. Why: keep execution and code generation separate.
- Preview content uses ThemeDefinition tokens via inline styles/CSS vars; app chrome uses semantic Tailwind tokens. Why: user themes are data, the app theme is design system.
- Shared identity lives in src/profile (store + Ark default); packages default to core's emptyProfile and never ship personal data. Why: no personal data in published packages.
- Validation rules live in packages/core/src/validate.ts (no React). Why: CLI and renderer reuse.
- Pixel baselines in e2e/__screenshots__ are updated only deliberately (--update-snapshots + review, docs/BROWSER_TESTING.md). Why: no auto-approved visual changes.
- Packages keep "private": true until the release checklist in docs/PACKAGING_AND_RELEASE.md is done; publishing only via the manual OIDC workflow. Why: prevent accidental npm publish.
- SVG renderers read only SvgTheme (theme-adapter) and bundled fonts via setFontLoader; no remote fetches or system fonts. Why: deterministic, portable output.
- Playground compositions (several, named) persist in localStorage key devblocks.compositions.v2 via hooks/use-playground, read after mount. Why: no backend; avoids hydration mismatch.
- Route search params use Zod v4 schemas passed directly to validateSearch (no zod-adapter). Why: the adapter typed search as an index signature with Zod 4.
- Pure composition/undo logic lives in src/playground/composition.ts; whole-profile exports in src/export. Why: testable and reusable by a future CLI.
- CLI commands return exit codes and take an Io object (packages/cli/src/output.ts); never call process.exit or prompt outside bin.ts. Why: in-process tests and CI-safe behaviour.
- Every CLI filesystem path goes through resolveInside/readSmallText/writeText (packages/cli/src/fs-safe.ts). Why: path traversal and symlink safety.
- The CLI ships as one bundled file (bun run build:cli → packages/cli/dist, all font packs copied) with fonts and layout.wasm beside it. Why: runs without the web app's node_modules.
