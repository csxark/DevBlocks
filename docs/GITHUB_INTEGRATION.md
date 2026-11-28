# GitHub integration

DevBlocks reads public GitHub data through the standalone `@devblocks/github` provider. Core profile validation, React rendering, SVG rendering, and ordinary CLI builds do not make network requests. The browser connection uses the unauthenticated REST API and requires only a username.

On the Profile page, users can preview the returned profile and repositories, choose identity fields, search and reorder repositories, and explicitly import selected projects. Empty identity fields may be filled; existing values are preserved. Repository import appends selected items and does not replace a project with the same URL. Repository language is metadata and is not automatically added to Skills.

The CLI stores snapshots only after `devblocks profile fetch`; `build` and `sync` may then consume that local snapshot offline, filling blank identity values while preserving non-empty manual fields and projects. Browser and CLI snapshots contain normalized public data, never raw API responses.

The API returns public information only. No token, OAuth, private repository access, organization access, or GitHub write operation is implemented. Profile and repository requests go to `api.github.com`; a user-selected HTTPS avatar from `avatars.githubusercontent.com` may be loaded directly by the browser. No image proxy is used. SVG output continues to use its existing safe asset behavior and initials fallback.

Public events are optional and delayed. They must not be used as a contribution calendar or total contribution count. The contribution heatmap remains labelled sample/unavailable until an authenticated GraphQL adapter exists. See [data model](GITHUB_DATA_MODEL.md), [cache and limits](GITHUB_CACHING_AND_LIMITS.md), and [CLI](GITHUB_CLI.md).
