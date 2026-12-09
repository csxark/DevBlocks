## Summary

<!-- Describe what this pull request changes and why. -->

## Related Issue

<!-- Reference any related issue (e.g., Fixes #123), or state "N/A". -->

## Change Type

- [ ] Bug fix (non-breaking change addressing an issue)
- [ ] Feature (non-breaking addition to packages, CLI, or web app)
- [ ] Community registry manifest (declarative JSON preset or composition)
- [ ] Refactor or tooling improvement
- [ ] Documentation update
- [ ] Breaking change

## Implementation

<!-- Outline key modules changed, package boundaries affected, and any design trade-offs. -->

## Testing

List commands run locally and observed outcomes:

- [ ] `npx tsc --noEmit`
- [ ] `npm run lint`
- [ ] `npx prettier --check` on changed files
- [ ] `npm test`
- [ ] `npm run build:packages` & `npm run build:cli`
- [ ] `npm run build`
- [ ] `npm run test:e2e` (if UI, routing, or renderer behavior changed)

## Screenshots

<!-- Attach before/after screenshots for UI or SVG visual changes. Note Linux CI visual baseline review if editing on Windows/macOS. -->

## Documentation

<!-- Confirm whether README.md, CONTRIBUTING.md, PLAN.md, CHANGELOG.md, or docs/ were updated if interfaces or workflows changed. -->

## Breaking Changes

<!-- Describe any incompatible API, schema, CLI flag, or lockfile changes and migration steps, or write "None". -->

## Security Considerations

<!-- Confirm input validation, URL/path bounds, token isolation (server-only OAuth), and zero arbitrary code execution in declarative manifests. -->

## License and Asset Confirmation

- [ ] Any added code, dependencies, fonts, icons, or examples are compatible with DevBlocks' MIT license and documented in `THIRD_PARTY_NOTICES.md` where applicable.

## Contributor Checklist

- [ ] Package boundaries verified (`packages/core/test/boundaries.test.ts` passes).
- [ ] No hardcoded credentials, secrets, `.dev.vars`, or private personal data included.
- [ ] Changes stay focused and reviewable without unrelated formatting diffs.
