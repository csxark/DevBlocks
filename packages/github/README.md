# @devblocks/github

Read-only public GitHub REST provider for DevBlocks. The package validates API responses, normalizes profile, repository, and public event data, and creates portable versioned snapshots. It has no dependency on DevBlocks core, React, the website, or the CLI.

```ts
import { createGithubRestProvider, makeGithubSnapshot } from "@devblocks/github";

const github = createGithubRestProvider();
const user = await github.getUserProfile("octocat");
const repos = await github.getRepositories("octocat", { maxResults: 50, sort: "updated" });
const snapshot = makeGithubSnapshot(user.data, repos.data, user.fetchedAt, github.getRateLimitStatus());
```

Only call the provider on an explicit user action. It uses GitHub's unauthenticated public endpoints and never requests private data. See the repository's `docs/GITHUB_*.md` for cache behavior, attribution, and data limitations.
