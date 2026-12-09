# React components

Generated from the registry manifests. Every component also takes `theme`, `profile`, `className`, `style`, `id` and `aria-label`.

## ProfileHero

A focused introduction block with avatar, handle and tagline.

| Prop         | Type                             | Default  | Notes                                                      |
| ------------ | -------------------------------- | -------- | ---------------------------------------------------------- |
| `name`       | `string`                         | —        | Follows profile: Display name.                             |
| `tagline`    | `string`                         | —        | Follows profile: Tagline.                                  |
| `username`   | `string`                         | —        | Follows profile: GitHub username.                          |
| `bio`        | `string`                         | —        | Follows profile: Bio.                                      |
| `links`      | `string[]`                       | —        | Follows profile: Links. One URL per line.                  |
| `avatarUrl`  | `string`                         | —        | Follows profile: Avatar URL. Leave empty to show initials. |
| `background` | `"solid"` \| `"grid"` \| `"bar"` | `"grid"` |                                                            |
| `accent`     | `string`                         | `""`     | Empty uses the theme accent.                               |

```tsx
<ProfileHero theme="github-dark" background="bar" />
```

## DeveloperStats

A compact card of GitHub activity. Shows sample numbers until the live API is connected.

| Prop          | Type                 | Default  | Notes                             |
| ------------- | -------------------- | -------- | --------------------------------- |
| `username`    | `string`             | —        | Follows profile: GitHub username. |
| `showStars`   | `boolean`            | `true`   |                                   |
| `showCommits` | `boolean`            | `true`   |                                   |
| `showPRs`     | `boolean`            | `true`   |                                   |
| `showIssues`  | `boolean`            | `false`  |                                   |
| `showContrib` | `boolean`            | `true`   |                                   |
| `layout`      | `"list"` \| `"grid"` | `"list"` |                                   |
| `width`       | `number`             | `440`    |                                   |

```tsx
<DeveloperStats theme="github-dark" showIssues={false} showContrib={false} width={360} />
```

## SkillMatrix

Your technologies as a grid or pills, with optional icons.

| Prop        | Type                  | Default  | Notes                                  |
| ----------- | --------------------- | -------- | -------------------------------------- |
| `skills`    | `string[]`            | —        | Follows profile: Skills. One per line. |
| `showIcons` | `boolean`             | `true`   |                                        |
| `layout`    | `"grid"` \| `"pills"` | `"grid"` |                                        |
| `columns`   | `number`              | `3`      |                                        |
| `spacing`   | `number`              | `8`      |                                        |

```tsx
<SkillMatrix theme="github-dark" layout="pills" />
```

## ProjectShowcase

Highlight a repository with description, stack and stars.

| Prop          | Type                    | Default  | Notes                                              |
| ------------- | ----------------------- | -------- | -------------------------------------------------- |
| `title`       | `string`                | —        | Follows profile: First project name.               |
| `description` | `string`                | —        | Follows profile: First project description.        |
| `repoUrl`     | `string`                | —        | Follows profile: First project URL.                |
| `tags`        | `string[]`              | —        | Follows profile: First project tags. One per line. |
| `status`      | `string`                | `""`     | Optional, e.g. “Active” or “Beta”.                 |
| `stars`       | `number`                | `0`      | Typed by hand, not fetched. 0 hides it.            |
| `layout`      | `"card"` \| `"compact"` | `"card"` |                                                    |

```tsx
<ProjectShowcase theme="github-dark" layout="compact" />
```

## ContributionTimeline

A contribution heatmap. Uses an explicitly imported `profile.githubContributionCalendar` when its username matches; otherwise it renders a labelled sample pattern. The calendar is never inferred from REST events.

| Prop         | Type      | Default | Notes                             |
| ------------ | --------- | ------- | --------------------------------- |
| `username`   | `string`  | —       | Follows profile: GitHub username. |
| `weeks`      | `number`  | `30`    |                                   |
| `showLabels` | `boolean` | `true`  |                                   |
| `showLegend` | `boolean` | `true`  |                                   |

```tsx
<ContributionTimeline theme="github-dark" weeks={52} />
```

## TerminalIntroduction

Introduce yourself as a terminal session with a blinking cursor.

| Prop          | Type       | Default         | Notes                                                                                                  |
| ------------- | ---------- | --------------- | ------------------------------------------------------------------------------------------------------ |
| `user`        | `string`   | —               | Follows profile: GitHub username.                                                                      |
| `prompt`      | `string`   | `"$"`           |                                                                                                        |
| `windowTitle` | `string`   | `"zsh — 80×24"` |                                                                                                        |
| `lines`       | `string[]` | —               | Follows profile: Name, tagline, skills and projects. Start a line with “$ ” to render it as a command. |
| `showCursor`  | `boolean`  | `true`          |                                                                                                        |

```tsx
<TerminalIntroduction theme="github-dark" showCursor={false} />
```

## MaintainerCard

Show the open-source work you contribute to, with an optional sponsor link.

| Prop          | Type       | Default        | Notes                                                     |
| ------------- | ---------- | -------------- | --------------------------------------------------------- |
| `name`        | `string`   | —              | Follows profile: Display name.                            |
| `since`       | `string`   | `""`           | Optional year.                                            |
| `projects`    | `string[]` | —              | Follows profile: Open-source contributions. One per line. |
| `sponsorsUrl` | `string`   | `""`           |                                                           |
| `role`        | `string`   | `"Maintainer"` | Shown in the badge.                                       |
| `showBadge`   | `boolean`  | `true`         |                                                           |

```tsx
<MaintainerCard theme="github-dark" showBadge={false} />
```

## TechnologyStack

Group your tools into frontend, backend and tooling.

| Prop           | Type       | Default | Notes                                                                   |
| -------------- | ---------- | ------- | ----------------------------------------------------------------------- |
| `frontend`     | `string[]` | —       | Follows profile: Skills. One per line. Starts with your profile skills. |
| `backend`      | `string[]` | `[]`    | One per line.                                                           |
| `tooling`      | `string[]` | `[]`    | One per line.                                                           |
| `showHeadings` | `boolean`  | `true`  |                                                                         |

```tsx
<TechnologyStack theme="github-dark" showHeadings={false} />
```
