# DevBlocks CLI

`devblocks` turns a JSON config and a profile file into the same SVG cards the website exports, and keeps a section of your README pointing at them. It runs offline, needs no account and never fetches anything from the network.

> Status: the CLI is a **local workspace package**. It is not published to npm, so `npx devblocks` does not work yet. Use the local build below.

## Install (local development)

```sh
npm ci                   # install locked workspace dependencies
npm run build:cli        # writes packages/cli/dist/devblocks.mjs (+ fonts/, layout.wasm)
node packages/cli/dist/devblocks.mjs --help
```

`packages/cli/dist/` is self-contained: copy the folder anywhere with Node 20+ and run `node devblocks.mjs`. Inside this repo, `npm run devblocks -- <command>` is a shortcut.

Global options (every command): `--cwd <dir>`, `-y/--yes`, `--dry-run`, `--overwrite`, `--json`, `-q/--quiet`, `--verbose`, `-v/--version`, `-h/--help`. Exit codes: `0` success, `1` failure or validation errors, `2` bad usage.

## Workflow

```sh
devblocks init                       # asks for name, GitHub username, theme, starter components
devblocks add skill-matrix project-showcase
# edit devblocks.profile.json and devblocks.config.json
devblocks validate
devblocks build                      # assets/devblocks/*.svg
devblocks sync                       # updates README.md between the markers
```

### init

Creates `devblocks.config.json`, `devblocks.profile.json` and `assets/devblocks/`. Interactive in a terminal; `--defaults` (or no terminal, e.g. CI) uses defaults. Flags: `--theme`, `--components a,b`, `--name`, `--username`, `--heading`. The profile starts blank apart from what you typed — skills, projects, contributions and statistics are never invented. An existing config is refused unless `--overwrite`; an existing profile is kept unless `--overwrite`.

### add / remove

`devblocks add <id...>` appends built-in components (slug or `devblocks/<slug>`) in order, prints version, outputs and dependencies, and skips ones already installed (`--overwrite` resets their props). `devblocks remove <id...>` (alias `rm`) deletes entries from the config; generated SVGs are left on disk. Both support `--dry-run` and ask for confirmation in a terminal unless `--yes`.

Installation is declarative: it only edits your config. No code is downloaded or executed; renderers come from the built-in, version-controlled registry.

### list

`devblocks list` shows all 8 built-in components with id, name, category, version, description, themes and export targets. `--installed` shows your project's components with enabled state and theme. `--json` for scripts.

### validate

Checks config shape and version, component ids, theme ids, property values (types, URLs, colours, options, required fields), profile fields, duplicate entries and that output paths stay inside the project. `--json` prints `{ ok, issues: [{ severity, where, message }] }`.

### build

Renders every enabled component with the shared Satori engine, validates each SVG with the same security validator the website uses and writes it to the output folder. Files are named by slug; repeats get `-2`, `-3` (identical to the website's ZIP export). Unchanged files are not rewritten. A file in the output folder that DevBlocks did not create (tracked in `.devblocks-manifest.json`) is never overwritten without `--overwrite`. A component that fails produces no file — never a placeholder — and the command exits 1. The summary lists processed, generated, written, skipped, warnings, errors and duration.

Property problems (e.g. an empty required project title) are reported; the card is still drawn using the component's fallback, exactly as in the playground.

### sync

Writes Markdown image links between `<!-- devblocks:start -->` and `<!-- devblocks:end -->` in `output.readme` (default `README.md`). Everything outside the markers is preserved byte for byte. Without markers, a section is appended at the end. Duplicate or reversed markers are refused. Changing an existing README asks first, or needs `--yes` when there's no terminal. `--dry-run` prints the result, `--check` exits 1 if the section is out of date, `--heading "About me"` adds a heading (or set `output.heading`). Only plain Markdown and HTML comments are written.

## Configuration

```json
{
  "version": 1,
  "theme": "github-dark",
  "profile": "./devblocks.profile.json",
  "output": { "directory": "./assets/devblocks", "readme": "./README.md", "heading": "" },
  "components": [
    { "id": "profile-hero", "enabled": true, "props": {} },
    { "id": "skill-matrix", "enabled": true, "theme": "dracula", "props": { "layout": "pills" } },
    { "id": "terminal-intro", "enabled": false, "props": {} }
  ]
}
```

- `props` holds overrides only. Properties bound to the profile (name, username, tagline, skills…) follow `devblocks.profile.json` until you set them here. Run `devblocks list --json` or see each component page on the website for property keys.
- `theme` per component overrides the project theme. Themes: github-dark, github-light, dracula, nord, tokyo-night, catppuccin-mocha, one-dark, cyberpunk.
- Order in `components` is the README order. `enabled: false` keeps an entry but skips it.
- A config written by a newer CLI is refused with a message; older versions are migrated when a migration exists.

## Profile

`devblocks.profile.json` uses the same schema as the website's profile export (`displayName`, `username`, `githubUrl`, `avatarUrl`, `tagline`, `bio`, `links`, `skills`, `projects`, `experience`, `contributions`). You can export it from the website's Profile page and drop it in. Avatars must be small inline data URLs; web URLs show initials (no remote fetches).

## CI

```yaml
- run: node packages/cli/dist/devblocks.mjs validate
- run: node packages/cli/dist/devblocks.mjs build
- run: node packages/cli/dist/devblocks.mjs sync --check # fail if README is stale
```

With `CI` set or no terminal, the CLI never prompts: `init` uses defaults, `sync` needs `--yes` to modify an existing README.

## Troubleshooting

- **“No devblocks.config.json”** — run `devblocks init`, or pass `--cwd <project>`.
- **“points outside the project folder” / “symlink”** — output, README and profile paths must be relative and stay inside the project.
- **“exists and was not made by DevBlocks”** — a file with that name is already in the output folder; rename it or pass `--overwrite`.
- **“was not found. Reinstall dependencies or rebuild the CLI.”** — the fonts or `layout.wasm` next to `devblocks.mjs` are missing; run `npm run build:cli` again.
- **README markers error** — make sure there is exactly one start and one end marker, start first.
- Non-Latin text and emoji are not drawn (bundled fonts are Latin only); they still appear in the image alt text.
