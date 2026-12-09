# DevBlocks Community Registry Guide

The DevBlocks Community Registry distributes **declarative component presets and compositions** over static HTTPS JSON indexes, without remote code execution.

## Local Examples vs. Official Remote Registries

- **Local Sample Registry (`devblocks-examples`)**: Bundled inside `@devblocks/registry` and `examples/community-registry/` with `sample: true` for offline development, testing, and evaluation. These are local examples, not published third-party packages.
- **User-Configured Remote Registries**: Static HTTPS JSON registries explicitly added by the user via `devblocks registry add <alias> <https-url>` or the Community Gallery source manager.
- **Official Registry Status**: No official remote DevBlocks registry endpoint or repository URL is confirmed or hardcoded in Phase 4A.

## Concepts

- **Built-in Trusted Renderers**: The eight component implementations shipped in `@devblocks/react` and `@devblocks/renderer-svg`.
- **Component Preset (`component-preset`)**: A declarative manifest targeting one trusted built-in renderer with curated theme, props, and documentation.
- **Composition (`composition`)**: An ordered stack of multiple trusted built-in components with per-block props and themes.

## How Offline Installation & Rendering Work

1. `devblocks add community:<artifactId>` resolves the artifact from a configured/cached registry (or local examples), validates its schema, verifies its SHA-256 against the index, checks compatibility, and asks confirmation (unless `--yes`).
2. The validated manifest is saved locally at `.devblocks/community/<artifactId>.manifest.json`, pinned in `devblocks.lock.json`, and enabled in `devblocks.config.json`.
3. `devblocks validate`, `devblocks build`, and `devblocks sync` operate **100% offline**: they verify the local manifest's SHA-256 against `devblocks.lock.json` and render SVGs + README Markdown exclusively through the built-in Satori engine without contacting any registry host.
4. User overrides in `devblocks.config.json` (`props`) layer on top of the installed manifest and are preserved during explicit `devblocks update` operations.

## How Compatibility Is Evaluated

`evaluateCompatibility()` validates every artifact before discovery/installation:

- `schemaVersion`: Major must match `1` and minor must be `<= 0` (`1.0.0`); otherwise flagged `unsupportedSchema`.
- `minCoreVersion` / `maxCoreVersion`: Checked against `@devblocks/core` (`0.1.0`); major mismatches flag `breakingChange`.
- `rendererVersion`: Major must match `@devblocks/renderer-svg` `RENDERER_COMPAT_VERSION` (`0.1.0`).
- `registryVersion`: Major must match `@devblocks/registry` (`0.1.0`).
- Every referenced `renderer` must exist in `TRUSTED_RENDERER_SLUGS`.

Artifacts resolve to one of six explicit states: `available`, `installed`, `update-available`, `deprecated`, `incompatible`, or `unavailable`.

## CLI Workflow

### Manage Registry Sources

```sh
devblocks registry list
devblocks registry add my-community https://example.org/registry.json
devblocks registry update
devblocks registry remove my-community
```

### Discover & Inspect Artifacts

```sh
devblocks list --community
devblocks search neon
devblocks inspect community.neon-profile
```

### Install, Pin, Update & Build Offline

```sh
devblocks add community:community.neon-profile --yes
devblocks build
devblocks sync --yes
devblocks update community.neon-profile --yes
devblocks remove community.neon-profile --yes
```

## Contributing & Release Workflow

See [CONTRIBUTING.md](../CONTRIBUTING.md), [REGISTRY_SPECIFICATION.md](REGISTRY_SPECIFICATION.md), and [REGISTRY_SECURITY.md](REGISTRY_SECURITY.md) for creating presets/compositions, running `devblocks registry validate`, PR review criteria, and semantic versioning rules.
