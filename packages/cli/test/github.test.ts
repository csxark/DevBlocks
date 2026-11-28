// @vitest-environment node
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cli, tempProject } from "./helpers.ts";
import { loadProject, resolveGithubSnapshotProfile } from "../src/commands.ts";

describe("explicit GitHub CLI fetch", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("saves a validated snapshot and keeps build offline", async () => {
    const project = await tempProject();
    try {
      expect((await cli(project.dir, ["init", "--defaults", "--username", "octocat"])).code).toBe(
        0,
      );
      let calls = 0;
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL) => {
          calls++;
          if (String(input).includes("/repos?"))
            return new Response(
              JSON.stringify([
                {
                  id: 9,
                  name: "hello",
                  full_name: "octocat/hello",
                  html_url: "https://github.com/octocat/hello",
                  stargazers_count: 0,
                  topics: [],
                },
              ]),
              {
                status: 200,
                headers: { "content-type": "application/json", "x-ratelimit-remaining": "0" },
              },
            );
          return new Response(
            JSON.stringify({
              login: "octocat",
              id: 1,
              name: "The Octocat",
              bio: "A mascot",
              html_url: "https://github.com/octocat",
              public_repos: 1,
              followers: 0,
              following: 0,
              public_gists: 0,
            }),
            {
              status: 200,
              headers: { "content-type": "application/json", "x-ratelimit-remaining": "0" },
            },
          );
        }),
      );
      const fetched = await cli(project.dir, [
        "profile",
        "fetch",
        "--provider",
        "github",
        "--username",
        "octocat",
      ]);
      expect(fetched.code).toBe(0);
      expect(calls).toBe(2);
      const snapshot = JSON.parse(
        await readFile(path.join(project.dir, ".devblocks", "data", "github-profile.json"), "utf8"),
      );
      expect(snapshot).toMatchObject({
        username: "octocat",
        status: "fresh",
        profile: { followers: 0 },
        repositories: [{ fullName: "octocat/hello", stars: 0 }],
      });
      const calendar = {
        source: "github",
        username: "octocat",
        from: "2025-01-01",
        to: "2025-12-31",
        fetchedAt: "2026-01-01T00:00:00Z",
        status: "fresh",
        totalContributions: 12,
        totalCommits: 8,
        totalIssueContributions: 2,
        totalPullRequestContributions: 2,
        weeks: [
          {
            firstDay: "2025-12-28",
            days: [
              { date: "2025-12-28", count: 2, level: 2, weekday: 0 },
              { date: "2025-12-29", count: 10, level: 4, weekday: 1 },
            ],
          },
        ],
      };
      await writeFile(
        path.join(project.dir, ".devblocks", "data", "github-profile.json"),
        JSON.stringify({ ...snapshot, contributionCalendar: calendar }),
      );
      const cached = await cli(project.dir, [
        "profile",
        "fetch",
        "--provider",
        "github",
        "--username",
        "octocat",
      ]);
      expect(cached.code).toBe(0);
      expect(cached.out).toContain("fresh cached");
      expect(calls).toBe(2);
      expect((await cli(project.dir, ["add", "contribution-timeline"])).code).toBe(0);
      const beforeBuild = calls;
      expect((await cli(project.dir, ["build"])).code).toBe(0);
      expect(calls).toBe(beforeBuild);
      const svg = await readFile(
        path.join(project.dir, "assets", "devblocks", "profile-hero.svg"),
        "utf8",
      );
      expect(svg.match(/<title>(.*?)<\/title>/)?.[1]).toBe("The Octocat — @octocat");
      const contributionSvg = await readFile(
        path.join(project.dir, "assets", "devblocks", "contribution-timeline.svg"),
        "utf8",
      );
      expect(contributionSvg).toContain("12 contributions");
      const loaded = await loadProject(project.dir);
      expect(loaded.ok).toBe(true);
      if (loaded.ok) {
        const merged = resolveGithubSnapshotProfile(
          {
            ...loaded.project.profile,
            displayName: "My curated name",
            tagline: "My manual tagline",
            projects: [
              {
                name: "Hello",
                description: "My own project description",
                url: "https://github.com/octocat/hello",
                tags: [],
              },
            ],
          },
          snapshot,
          Date.parse(snapshot.fetchedAt) + 1_000,
        );
        expect(merged.displayName).toBe("My curated name");
        expect(merged.tagline).toBe("My manual tagline");
        expect(merged.projects).toHaveLength(1);
        expect(merged.projects[0]?.description).toBe("My own project description");
        expect(merged.githubStats).toMatchObject({ followers: 0, status: "fresh" });
        expect(merged.githubFieldSources?.bio).toMatchObject({ source: "github", status: "fresh" });
        const withCalendar = resolveGithubSnapshotProfile(
          loaded.project.profile,
          { ...snapshot, contributionCalendar: calendar },
          Date.parse(calendar.fetchedAt) + 1_000,
        );
        expect(withCalendar.githubContributionCalendar).toMatchObject({
          source: "github",
          totalContributions: 12,
          status: "fresh",
        });
      }
      const refreshed = await cli(project.dir, [
        "profile",
        "fetch",
        "--provider",
        "github",
        "--username",
        "octocat",
        "--refresh",
      ]);
      expect(refreshed.code).toBe(0);
      expect(calls).toBe(4);
      const refreshedSnapshot = JSON.parse(
        await readFile(path.join(project.dir, ".devblocks", "data", "github-profile.json"), "utf8"),
      );
      expect(refreshedSnapshot.contributionCalendar.totalContributions).toBe(12);
      expect((await cli(project.dir, ["profile", "inspect", "--json"])).code).toBe(0);
    } finally {
      await project.cleanup();
    }
  });
});
