# DevBlocks Community Registry Specification (v1.0.0)

This document defines the declarative JSON protocol implemented by `@devblocks/registry`.

## 1. Static Registry Layout

```text
registry.json
components/
  profile-presets/
    neon-profile/
      manifest.json
  compositions/
    developer-portfolio/
      manifest.json
```

## 2. Registry Index (`registry.json`)

Maximum size: **512 KB** (`524,288` bytes). Strict schema (`.strict()`).

| Field                        | Type                                  | Description                                                  |
| ---------------------------- | ------------------------------------- | ------------------------------------------------------------ |
| `schemaVersion`              | Semver (`"1.0.0"`)                    | Registry index schema version                                |
| `id`                         | Slug                                  | Stable registry identifier                                   |
| `name`                       | String                                | Human-readable registry name                                 |
| `description`                | String                                | Summary of the registry                                      |
| `owner`                      | `{ name, handle?, url? }`             | Registry maintainer metadata                                 |
| `website`                    | Optional HTTPS URL                    | Public website (must pass safe HTTPS check)                  |
| `repositoryUrl`              | Optional HTTPS URL                    | Source repository URL                                        |
| `version`                    | Semver                                | Published registry version                                   |
| `updatedAt`                  | ISO-8601 UTC                          | Last update timestamp                                        |
| `artifactCount`              | Integer                               | Must equal `artifacts.length`                                |
| `supportedDevBlocksVersions` | `{ minCore, maxCore?, minRegistry? }` | Core compatibility range                                     |
| `artifacts`                  | `RegistryIndexEntry[]`                | Compact searchable entries (avoids eager manifest downloads) |

### Index Entry Fields

Each `RegistryIndexEntry` provides compact discovery metadata: `id`, `slug`, `name`, `description`, `author`, `version`, `license`, `type`, `category`, `keywords`, `manifestPath` (relative `.json` path without `..`), `sha256` (64 lowercase hex chars), `renderer` or `renderers`, `supportedThemes`, `defaultTheme`, `supportedExportFormats`, `compatibility`, optional `deprecated`, and optional `sample`.

## 3. Artifact Manifest (`manifest.json`)

Maximum size: **64 KB** (`65,536` bytes). Strict schema (`.strict()`).

### Common Fields

- `schemaVersion`: `"1.0.0"` (must equal `compatibility.schemaVersion`)
- `id`: `<namespace>.<slug>` lowercase identifier (must end with `.<slug>`)
- `slug`: lowercase hyphenated slug
- `name`, `description`, `author`, `version` (semver), `license` (SPDX-style)
- `category`: one of `Profile | Statistics | Skills | Projects | Contributions | Animations | Developer Tools | Banners | Community`
- `keywords`: 1–12 tags
- `preview`: `{ width, alt, thumbnailTheme? }`
- `docs`: `{ usage, notes }`
- `compatibility`: `{ schemaVersion, minCoreVersion, maxCoreVersion?, rendererVersion, registryVersion }`
- `supportedThemes`: `"all"` or array of built-in theme IDs
- `defaultTheme`: valid built-in theme ID
- `supportedExportFormats`: subset of `["github", "svg", "react"]`
- `dependencies`: only trusted renderer slugs or `@devblocks/*` package names
- `origin`: `{ registryId, registryName?, sourceUrl?, sample? }`

### Type: `component-preset`

```json
{
  "type": "component-preset",
  "renderer": "profile-hero",
  "theme": "cyberpunk",
  "props": {
    "background": "bar",
    "accent": "#00f0ff"
  }
}
```

### Type: `composition`

```json
{
  "type": "composition",
  "components": [
    { "renderer": "profile-hero", "props": { "background": "grid" } },
    { "renderer": "skill-matrix", "props": { "layout": "pills" } }
  ],
  "layout": { "direction": "vertical", "gap": 16 }
}
```

## 4. Lockfile (`devblocks.lock.json`)

Installed artifacts are pinned in `devblocks.lock.json` (`lockfileVersion: 1`) with `registrySource`, `registryId`, `artifactId`, `version`, `type`, `sha256`, `installedAt`, `compatibility`, `localManifestPath` (`.devblocks/community/<id>.manifest.json`), and `integrityNote`.

## 5. Compatibility Evaluation

Before an artifact is marked `available` or installed:

- `schemaVersion` must match supported major version `1` (`1.0.0`).
- `CORE_VERSION` (`0.1.0`) must satisfy `>= minCoreVersion` and (if specified) `<= maxCoreVersion` on the same major version.
- `RENDERER_COMPAT_VERSION` (`0.1.0`) and `REGISTRY_PACKAGE_VERSION` (`0.1.0`) must satisfy the manifest's `rendererVersion` and `registryVersion` constraints on matching major versions.
- Every referenced `renderer` must exist in the eight trusted built-in renderers.

Updates across major artifact versions (`X.0.0`) are treated as potentially breaking and require explicit `--allow-breaking` approval in `devblocks update`.
