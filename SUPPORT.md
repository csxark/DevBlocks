# Support

## Getting Help with DevBlocks

Start with these resources before opening a new issue:

1. **Project Overview & Setup**: [README.md](README.md)
2. **Documentation Index (`docs/`)**:
   - Architecture & Packages: [docs/PACKAGE_ARCHITECTURE.md](docs/PACKAGE_ARCHITECTURE.md)
   - CLI Reference: [docs/CLI.md](docs/CLI.md)
   - React Component Library: [docs/REACT_LIBRARY.md](docs/REACT_LIBRARY.md) & [docs/REACT_COMPONENTS.md](docs/REACT_COMPONENTS.md)
   - SVG Rendering Engine: [docs/RENDERING_ENGINE.md](docs/RENDERING_ENGINE.md)
   - Community Registry: [docs/COMMUNITY_REGISTRY.md](docs/COMMUNITY_REGISTRY.md) & [docs/REGISTRY_SPECIFICATION.md](docs/REGISTRY_SPECIFICATION.md)
   - GitHub Integration & Auth: [docs/GITHUB_INTEGRATION.md](docs/GITHUB_INTEGRATION.md), [docs/GITHUB_AUTHENTICATION.md](docs/GITHUB_AUTHENTICATION.md), & [docs/CLOUDFLARE_DEPLOYMENT.md](docs/CLOUDFLARE_DEPLOYMENT.md)
   - Testing & Baselines: [docs/BROWSER_TESTING.md](docs/BROWSER_TESTING.md)
3. **Contributor Guide**: [CONTRIBUTING.md](CONTRIBUTING.md)

## Reporting Bugs & Feature Requests

- **Bugs**: Open an issue using `.github/ISSUE_TEMPLATE/bug_report.yml` with reproduction steps, environment versions (`node -v`, OS), and failing output.
- **Feature Requests**: Use `.github/ISSUE_TEMPLATE/feature_request.yml`.
- **Component Proposals**: Use `.github/ISSUE_TEMPLATE/component_proposal.yml`.
- **Documentation Fixes**: Use `.github/ISSUE_TEMPLATE/documentation.yml`.
- **Questions**: Check existing issues or open Discussions if enabled on the repository.

## Common Troubleshooting

- **Missing fonts or `layout.wasm` in CLI builds**: Rebuild both workspace packages and the CLI bundle:
  ```sh
  npm run build:packages && npm run build:cli
  ```
- **GitHub Contribution Calendar unavailable locally**: Public REST profile and repository lookups work without credentials. GitHub GraphQL contribution calendar authorization remains disabled until a GitHub App client ID, secret, redirect URI, session secret, and Cloudflare Durable Object binding are configured (`.dev.vars.example` leaves credentials blank by default).
- **Windows symlink test skips**: On Windows without Developer Mode enabled, Node returns `EPERM` when creating test symlinks in `packages/cli/test/cli.test.ts` and `packages/cli/test/community.test.ts`. Linux CI runs every symlink test unconditionally.

## Security Issues

Never post security vulnerabilities or leaked tokens in public issues or support discussions. Follow [SECURITY.md](SECURITY.md) for private reporting.
