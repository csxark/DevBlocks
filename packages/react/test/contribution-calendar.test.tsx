import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ContributionTimeline } from "@devblocks/react";

const calendar = {
  source: "github" as const,
  username: "ada",
  from: "2025-01-01",
  to: "2025-12-31",
  fetchedAt: "2026-01-01T00:00:00Z",
  status: "fresh" as const,
  totalContributions: 1,
  totalCommits: 1,
  totalIssueContributions: 0,
  totalPullRequestContributions: 0,
  weeks: [
    {
      firstDay: "2025-12-28",
      days: [{ date: "2025-12-28", count: 1, level: 2 as const, weekday: 0 }],
    },
  ],
};

describe("ContributionTimeline", () => {
  it("uses a matching imported calendar and labels its source and freshness", () => {
    render(
      <ContributionTimeline
        username="ada"
        profile={{ username: "ada", githubContributionCalendar: calendar }}
      />,
    );
    expect(screen.getByText("GITHUB · CURRENT")).toBeTruthy();
    expect(screen.getByText(/1 contribution · retrieved 2026-01-01/)).toBeTruthy();
    expect(screen.queryByText("SAMPLE")).toBeNull();
  });

  it("keeps the sample pattern when the imported calendar belongs to another account", () => {
    render(
      <ContributionTimeline
        username="grace"
        profile={{ username: "grace", githubContributionCalendar: calendar }}
      />,
    );
    expect(screen.getByText("SAMPLE")).toBeTruthy();
    expect(screen.queryByText("GITHUB · CURRENT")).toBeNull();
  });
});
