# GitHub CLI commands

GitHub access is explicit and optional. After `devblocks init`, fetch a public profile and up to 100 owned repositories:

```sh
devblocks profile fetch --provider github --username csxark
devblocks profile fetch --provider github --username csxark --limit 25 --refresh
devblocks profile fetch --provider github --username csxark --dry-run --json
devblocks profile inspect --json
```

The command writes `.devblocks/data/github-profile.json`. A matching, sufficiently complete snapshot fetched within the configured 15-minute freshness window is reused unless `--refresh` is passed. It does not rewrite `devblocks.profile.json`; this preserves every manual profile field. `--cwd` is a global option. Snapshot paths are resolved inside the project with the CLI's symlink and traversal checks. `devblocks build` and README sync use a valid saved snapshot offline: blank identity fields are filled, imported metrics are sourced from GitHub, and repositories are appended only when their URLs are not already curated in the profile. Stale snapshots are visibly marked cached. No build or sync path makes a network request.
