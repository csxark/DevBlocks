# DevBlocks Community Registry Guide

The DevBlocks Community Registry distributes **declarative component presets and compositions** over static HTTPS JSON indexes, without remote code execution.

## Concepts

- **Built-in Trusted Renderers**: The eight component implementations shipped in `@devblocks/react` and `@devblocks/renderer-svg`.
- **Component Preset (`component-preset`)**: A declarative manifest targeting one trusted built-in renderer with curated theme, props, and documentation.
- **Composition (`composition`)**: An ordered stack of multiple trusted built-in components with per-block props and themes.
- **Static Registry**: A directory or HTTPS host serving `registry.json` alongside relative `manifest.json` files.

> **Note:** Local sample entries under `examples/community-registry/` and `SAMPLE_REGISTRY_INDEX` are bundled for offline development and testing. No official remote registry endpoint is hardcoded yet.

## CLI Workflow

### Manage Registry Sources

```sh
# List configured registries + built-in local examples
devblocks registry list

# Add a static HTTPS registry source
devblocks registry add my-community https://example.org/registry.json

# Refresh cached registry indexes
devblocks registry update

# Remove a registry source
devblocks registry remove my-community
```

### Discover & Inspect Artifacts

```sh
# List available community artifacts
devblocks list --community

# Search across configured registries and local examples
devblocks search neon

# Inspect metadata, compatibility, renderer allowlist, and SHA-256 hash
devblocks inspect community.neon-profile
```

### Install, Pin, Update & Build Offline

```sh
# Install a compatible artifact (writes .devblocks/community/* and devblocks.lock.json)
devblocks add community:community.neon-profile

# Render SVGs offline (never contacts remote registries)
devblocks build

# Sync managed README.md section
devblocks sync

# Check or apply explicitly approved updates
devblocks update community.neon-profile --yes

# Remove a community artifact
devblocks remove community.neon-profile
```

## Local Validation

Validate a single component folder (`manifest.json`) or a full registry directory (`registry.json`):

```sh
devblocks registry validate ./examples/community-registry/starter-preset
devblocks registry validate ./examples/community-registry
```
