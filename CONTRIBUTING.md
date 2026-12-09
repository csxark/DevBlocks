# Contributing to DevBlocks

DevBlocks welcomes contributions to core packages, documentation, and declarative community component presets and compositions.

## Declarative Community Contributions

In Phase 4A, community artifacts are **declarative JSON manifests** (`component-preset` or `composition`) that configure DevBlocks' eight trusted built-in renderers (`profile-hero`, `developer-stats`, `skill-matrix`, `project-showcase`, `contribution-timeline`, `terminal-intro`, `maintainer-card`, `tech-stack-grid`).

Community submissions must **never** include JavaScript, JSX, raw HTML, raw SVG, CSS injection, or install scripts.

### Quick Start

1. Copy a starter template from `examples/community-registry/starter-preset/manifest.json` or `examples/community-registry/starter-composition/manifest.json`.
2. Update `id` (`<namespace>.<slug>`), `slug`, `name`, `description`, `author`, `license`, `keywords`, `compatibility`, and `props` / `components`.
3. Validate locally using the DevBlocks CLI:

```sh
devblocks registry validate ./my-component
```

Or validate an entire static registry directory containing `registry.json`:

```sh
devblocks registry validate ./examples/community-registry
```

You can also paste your manifest JSON into `/community/submit` in the web app to run the same client-side validator.

### Automated Validation

Pull requests touching `examples/community-registry/**` or community registry packages trigger `.github/workflows/validate-registry.yml`, which checks:

- JSON syntax & 64 KB manifest / 512 KB index size limits
- Strict Zod schema compliance (unknown fields rejected)
- Valid `<namespace>.<slug>` identifier and semantic version (`x.y.z`)
- SPDX-style license metadata
- Trusted built-in renderer allowlisting
- Property type & value validation against the target component schema
- Compatibility metadata (`schemaVersion`, `minCoreVersion`, `rendererVersion`, `registryVersion`)
- Absence of executable fields, raw HTML/SVG/JSX, or unsafe URLs
- SHA-256 content consistency between `registry.json` and each `manifest.json`
- Duplicate IDs, slugs, and path conflicts

See [docs/COMMUNITY_REGISTRY.md](docs/COMMUNITY_REGISTRY.md), [docs/REGISTRY_SPECIFICATION.md](docs/REGISTRY_SPECIFICATION.md), and [docs/REGISTRY_SECURITY.md](docs/REGISTRY_SECURITY.md) for details.
