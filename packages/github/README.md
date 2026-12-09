# @devblocks/github

Native Web `fetch()` GitHub REST and GraphQL provider for DevBlocks. Validates responses with Zod, normalizes profile, repository, public activity, rate-limit quotas, and contribution calendars, and constructs portable snapshots. Depends on `@devblocks/core` and `zod`.

```ts
import { createGithubRestProvider, makeGithubSnapshot } from "@devblocks/github";

const github = createGithubRestProvider();
const user = await github.getUserProfile("octocat");
const repos = await github.getRepositories("octocat", { maxResults: 50, sort: "updated" });
const quota = await github.fetchRateLimit();
const snapshot = makeGithubSnapshot(user.data, repos.data, user.fetchedAt, quota.data.core);
```

- **Public REST (`createGithubRestProvider`)**: Calls unauthenticated public endpoints (`GET /users/{username}`, `/repos`, `/events/public`, `/repos/{owner}/{repo}`, `/rate_limit`) with ETag/`304` caching, `AbortController` timeouts, and 2 MiB response size caps.
- **Authenticated GraphQL (`createGithubGraphqlContributionProvider`)**: Executes server-side `POST https://api.github.com/graphql` queries using a caller-supplied bearer token; never store tokens in browser state.

Not published to npm yet. See `docs/GITHUB_INTEGRATION.md`, `docs/GITHUB_AUTHENTICATION.md`, and `docs/GITHUB_GRAPHQL.md` in the repository.
