# Contribution data model

The contribution calendar is a distinct, optional snapshot from the GitHub GraphQL provider. The normalized model and integrity rules are owned by `@devblocks/core` and reused by the GitHub provider, browser profile validation, and CLI snapshot validation. It is not inferred from public REST events, repository counts, or commit activity. Until a real calendar snapshot is imported, the existing contribution visualization remains labelled sample or unavailable.

## Normalized snapshot

`ContributionCalendarSnapshot` is validated by `@devblocks/github` and contains:

- `source: "github"`, the GitHub `username`, the requested `from`/`to` dates, and actual `fetchedAt` timestamp.
- `status: "fresh" | "stale"` for cache freshness.
- Calendar `totalContributions`, `totalCommits`, `totalIssueContributions`, and `totalPullRequestContributions`.
- Ordered weeks and days, with ISO dates, daily counts, normalized levels `0..4`, and weekday `0..6`.

The REST recent-events adapter remains separate and reports its own retrieval time and public-event limitations. Event counts are never labelled as contributions.

## Validation and integrity

The GraphQL adapter validates response structure, account identity, dates, numeric totals, and normalized levels before returning data. It additionally verifies that calendar dates are real and strictly ordered, weekdays agree with UTC dates, each week starts on its first returned day, and the sum of daily counts matches the reported calendar total. Invalid or internally inconsistent responses become explicit provider errors; they are not converted to zero-valued calendars.

Stale snapshots retain their original `fetchedAt` and are marked `stale`. Rate-limit metadata is returned separately. Rendering code receives only this normalized model, never raw GraphQL responses or access tokens.

## Import and rendering

Calendar data is persisted only after explicit user confirmation. Disconnecting authorization does not remove a previously imported snapshot. React and SVG renderers consume the same normalized snapshot; levels are mapped through DevBlocks theme tokens. SVG rendering does not fetch remote avatars or other user-provided URLs.

The snapshot is a bounded window returned by GitHub, not an unrestricted lifetime history. GitHub may revise its contribution definitions or visibility behavior. It is therefore displayed with source and retrieval timestamp, and should not be combined with REST event counts as though they shared semantics.
