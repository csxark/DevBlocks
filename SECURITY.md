# Security Policy

## Supported Versions

DevBlocks packages are currently pre-release (`0.1.0`, `"private": true` in workspace manifests) and are distributed directly from the `main` development branch. Security fixes are applied directly to `main`.

| Version / Branch             | Security Support                  |
| ---------------------------- | --------------------------------- |
| `main` (pre-release `0.1.0`) | Supported                         |
| Older local snapshots        | Best-effort via upgrade to `main` |

## Reporting a Vulnerability

**Please do not report security vulnerabilities in public GitHub issues, pull requests, or discussions.**

To report a security issue privately:

1. Use **GitHub Private Vulnerability Reporting** (`Security` -> `Advisories` -> `Report a vulnerability`) if enabled on the repository.
2. If private vulnerability reporting is not yet enabled on a fork or mirror, open a minimal private contact request with the repository maintainers (without posting exploit details publicly) before sharing sensitive payloads.

Please include in your report:

- Description of the vulnerability and affected package (`@devblocks/core`, `@devblocks/registry`, `@devblocks/renderer-svg`, `@devblocks/react`, `@devblocks/github`, `@devblocks/cli`, or the web application / Worker backend).
- Clear reproduction steps or a minimal proof-of-concept manifest/payload.
- Expected security boundary behavior vs. observed behavior.
- Potential impact (e.g., SVG/HTML injection, path traversal, token exposure, SSRF, prototype pollution).

## Triage and Remediation Policy

- **Acknowledgment**: Maintainers aim to acknowledge private reports promptly and confirm reproducibility cleanly.
- **Triage**: Verified reports are classified by severity (XSS/script injection, credential exposure, path/symlink escape, SSRF, DoS, or schema bypass).
- **Remediation**: Patches are developed privately with regression tests added to `packages/registry/test/security.test.ts`, `packages/cli/test/`, `src/server/`, or `@devblocks/renderer-svg/test/` prior to merge.
- **Disclosure**: Coordinated public disclosure occurs once a fix is merged and documented cleanly.

## Security Architecture References

- **Community Registry Threat Model**: [docs/REGISTRY_SECURITY.md](docs/REGISTRY_SECURITY.md)
- **GitHub OAuth & Cloudflare Durable Object Boundary**: [docs/GITHUB_AUTHENTICATION.md](docs/GITHUB_AUTHENTICATION.md) and [docs/CLOUDFLARE_DEPLOYMENT.md](docs/CLOUDFLARE_DEPLOYMENT.md)
- **SVG Output Validation**: `validateSvg()` in [packages/renderer-svg/src/engine/svg-validator.ts](packages/renderer-svg/src/engine/svg-validator.ts)
- **CLI Filesystem Containment**: `resolveInside()` in [packages/cli/src/fs-safe.ts](packages/cli/src/fs-safe.ts)
