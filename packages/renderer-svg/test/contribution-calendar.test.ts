// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { getTheme, emptyProfile } from "@devblocks/core";
import { renderToSvg } from "@devblocks/renderer-svg";
import { useNodeFonts } from "../src/node";

beforeAll(() => useNodeFonts());

const calendar = {
  source: "github" as const,
  username: "ada",
  from: "2025-01-01",
  to: "2025-12-31",
  fetchedAt: "2026-01-01T00:00:00Z",
  status: "stale" as const,
  totalContributions: 12,
  totalCommits: 8,
  totalIssueContributions: 2,
  totalPullRequestContributions: 2,
  weeks: [
    {
      firstDay: "2025-12-28",
      days: [{ date: "2025-12-28", count: 2, level: 2 as const, weekday: 0 }],
    },
  ],
};

describe("SVG contribution calendar", () => {
  it("uses a matching validated profile calendar and reports its freshness accessibly", async () => {
    const result = await renderToSvg(
      "contribution-timeline",
      { username: "ada", weeks: 8 },
      { ...emptyProfile, username: "ada", githubContributionCalendar: calendar },
      getTheme("github-dark"),
    );
    expect(result.metadata.alt).toContain("12 contributions");
    expect(result.metadata.alt).toContain("stale data");
    expect(result.svg).toContain("stale data");
  });

  it("keeps the existing labelled sample fallback without a matching calendar", async () => {
    const result = await renderToSvg(
      "contribution-timeline",
      { username: "grace", weeks: 8 },
      { ...emptyProfile, username: "grace", githubContributionCalendar: calendar },
      getTheme("github-dark"),
    );
    expect(result.metadata.alt).toContain("sample pattern, not live data");
    expect(result.svg).toContain("sample pattern, not live data");
  });
});
