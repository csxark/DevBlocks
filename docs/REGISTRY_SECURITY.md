# DevBlocks Community Registry Security Model

Every registry index and manifest is treated as **untrusted input**.

## Core Security Guarantees

1. **Declarative Data Only**: Community artifacts contain only JSON configuration. DevBlocks never downloads, evaluates, or bundles remote JavaScript, TypeScript, JSX, CSS, or lifecycle scripts.
2. **Strict Renderer Allowlist**: Manifests may only reference the eight built-in renderers (`profile-hero`, `developer-stats`, `skill-matrix`, `project-showcase`, `contribution-timeline`, `terminal-intro`, `maintainer-card`, `tech-stack-grid`). Unknown renderers are rejected.
3. **Strict Schema & Prototype Pollution Protection**:
   - All Zod schemas use `.strict()` to reject unknown keys.
   - Raw JSON is checked for `__proto__`, `constructor`, and `prototype` keys before validation.
   - Forbidden executable field names (`script`, `jsx`, `html`, `svg`, `eval`, `render`, `postinstall`, `onload`, etc.) are explicitly rejected.
4. **Payload Sanitization**: All strings are recursively scanned to reject `<script>`, `<iframe>`, `<svg>`, raw HTML tags, `javascript:` / `vbscript:` / executable `data:` URIs, inline event handlers, and `eval(` / `new Function(` / `import(` expressions.
5. **Property Schema Enforcement**: Every preset or composition property is validated against the target built-in component's `properties` definition using `validateValue()`.
6. **Network & SSRF Hardening (`RegistryClient`)**:
   - HTTPS only (`http://`, `file://`, `ftp://` rejected).
   - Blocks `localhost`, loopback (`127.0.0.1`, `::1`), link-local (`169.254.*`), private RFC1918/RFC4193 IP ranges, `.local`/`.internal` hostnames, non-443 ports, and embedded URL credentials.
   - Blocks HTTP redirects (`redirect: "error"` and `res.redirected` check).
   - Enforces request timeouts and strict response byte limits (512 KB index / 64 KB manifest).
   - Sends `credentials: "omit"` and never forwards GitHub tokens or profile credentials.
   - Same-origin containment for `manifestPath` resolution and `resolveInside()` path-traversal/symlink checks in the CLI.
7. **Content Hash Integrity vs. Publisher Identity**:
   - `sha256` hashes verify **content consistency** between a fetched `manifest.json` (or local lockfile-pinned manifest) and the `registry.json` index.
   - A valid schema and matching SHA-256 hash do **not** represent cryptographic publisher identity or endorsement.
8. **Offline Determinism & Explicit Updates**:
   - `devblocks build`, `devblocks sync`, and `devblocks validate` operate 100% offline against lockfile-pinned manifests.
   - Installed artifacts are never auto-updated when remote registry data changes; users must explicitly approve updates.
   - Installed presets cannot override renderer security settings (`validateSvg`, allowlisted renderers, or path confinement).
   - All CLI paths use `resolveInside()` (blocking `..` traversal, absolute paths, NUL bytes, and symlink escapes; tested unconditionally on Linux CI and skipped on Windows only when OS symlink creation raises `EPERM`).
