import { describe, expect, it, vi } from "vitest";
import {
  createGithubGraphqlContributionProvider,
  GithubContributionError,
  githubContributionCalendarSchema,
} from "../src/index.ts";

const payload = {
  data: {
    user: {
      login: "octocat",
      contributionsCollection: {
        contributionCalendar: {
          totalContributions: 3,
          weeks: [
            {
              firstDay: "2026-01-04",
              contributionDays: [
                {
                  date: "2026-01-04",
                  contributionCount: 3,
                  contributionLevel: "SECOND_QUARTILE",
                  weekday: 0,
                },
              ],
            },
          ],
        },
        totalCommitContributions: 2,
        totalIssueContributions: 1,
        totalPullRequestContributions: 0,
      },
    },
    rateLimit: {
      limit: 5000,
      remaining: 4999,
      resetAt: "2026-01-01T00:00:00Z",
      cost: 1,
    },
  },
};

const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "x-ratelimit-remaining": "4999",
    },
  });

describe("GitHub GraphQL contribution provider", () => {
  it("normalizes the calendar and contribution totals without exposing raw levels", async () => {
    const fetcher = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      expect(String(url)).toBe("https://api.github.com/graphql");
      expect((init?.headers as Record<string, string>)["Authorization"]).toBe(
        "Bearer server-token",
      );
      const request = JSON.parse(String(init?.body)) as {
        query: string;
        variables: { login: string; from: string; to: string };
      };
      expect(request.query).toContain("contributionsCollection");
      expect(request.variables.login).toBe("octocat");
      expect(request.variables.from).toMatch(/^\d{4}-\d{2}-\d{2}T00:00:00Z$/);
      return response(payload);
    }) as unknown as typeof fetch;
    const provider = createGithubGraphqlContributionProvider({
      token: "server-token",
      fetch: fetcher,
    });
    const result = await provider.getContributionCalendar("octocat");

    expect(result.calendar).toMatchObject({
      source: "github",
      username: "octocat",
      totalContributions: 3,
      totalCommits: 2,
      totalIssueContributions: 1,
      totalPullRequestContributions: 0,
      weeks: [{ days: [{ count: 3, level: 2, weekday: 0 }] }],
    });
    expect(githubContributionCalendarSchema.safeParse(result.calendar).success).toBe(true);
    expect(result.rateLimit.remaining).toBe(4999);
  });

  it("validates usernames, date ranges, GraphQL errors and rate limits", async () => {
    const provider = createGithubGraphqlContributionProvider({
      token: "server-token",
      fetch: (async () =>
        response({ errors: [{ message: "rate limited", type: "RATE_LIMITED" }] })) as typeof fetch,
    });
    await expect(
      provider.getContributionCalendar("octocat", { from: "2026-02-01", to: "2026-01-01" }),
    ).rejects.toThrow("Contribution range");
    await expect(provider.getContributionCalendar("bad--name")).rejects.toThrow();
    await expect(provider.getContributionCalendar("octocat")).rejects.toMatchObject({
      name: "GithubContributionError",
      status: 403,
    });
  });

  it("rejects contribution totals that do not match the ordered daily calendar", async () => {
    const inconsistent = structuredClone(payload);
    inconsistent.data.user.contributionsCollection.contributionCalendar.totalContributions = 4;
    const provider = createGithubGraphqlContributionProvider({
      token: "server-token",
      fetch: (async () => response(inconsistent)) as typeof fetch,
    });

    await expect(provider.getContributionCalendar("octocat")).rejects.toThrow(
      "internally inconsistent contribution calendar",
    );
  });

  it("rejects out-of-order days and weekday mismatches", async () => {
    const outOfOrder = structuredClone(payload);
    outOfOrder.data.user.contributionsCollection.contributionCalendar.weeks[0]!.contributionDays = [
      {
        date: "2026-01-05",
        contributionCount: 1,
        contributionLevel: "FIRST_QUARTILE",
        weekday: 1,
      },
      {
        date: "2026-01-04",
        contributionCount: 2,
        contributionLevel: "SECOND_QUARTILE",
        weekday: 0,
      },
    ];
    const wrongWeekday = structuredClone(payload);
    wrongWeekday.data.user.contributionsCollection.contributionCalendar.weeks[0]!.contributionDays[0]!.weekday = 1;

    for (const invalid of [outOfOrder, wrongWeekday]) {
      const provider = createGithubGraphqlContributionProvider({
        token: "server-token",
        fetch: (async () => response(invalid)) as typeof fetch,
      });
      await expect(provider.getContributionCalendar("octocat")).rejects.toThrow(
        "internally inconsistent contribution calendar",
      );
    }
  });

  it("serves stale data while revalidating and surfaces errors after expiry", async () => {
    let now = Date.parse("2026-01-01T00:00:00Z");
    let calls = 0;
    const fetcher = vi.fn(async () => {
      calls++;
      if (calls > 1) throw new Error("offline");
      return response(payload);
    });
    const provider = createGithubGraphqlContributionProvider({
      token: "server-token",
      fetch: fetcher as unknown as typeof fetch,
      now: () => now,
      ttlMs: 100,
      staleMs: 1000,
    });
    await provider.getContributionCalendar("octocat", { from: "2025-12-01", to: "2025-12-02" });
    now += 101;
    const stale = await provider.getContributionCalendar("octocat", {
      from: "2025-12-01",
      to: "2025-12-02",
    });
    expect(stale.calendar.status).toBe("stale");
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    now += 1000;
    await expect(
      provider.getContributionCalendar("octocat", {
        from: "2025-12-01",
        to: "2025-12-02",
      }),
    ).rejects.toBeInstanceOf(GithubContributionError);
  });

  it("enforces response size bounds and AbortController timeout on GraphQL requests", async () => {
    const slowFetch = vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      });
    });
    const timeoutProvider = createGithubGraphqlContributionProvider({
      token: "server-token",
      fetch: slowFetch as unknown as typeof fetch,
      timeoutMs: 15,
    });
    await expect(timeoutProvider.getContributionCalendar("octocat")).rejects.toThrow("timed out");

    const boundedProvider = createGithubGraphqlContributionProvider({
      token: "server-token",
      fetch: vi.fn(async () => response(payload)) as unknown as typeof fetch,
      maxResponseBytes: 50,
    });
    await expect(boundedProvider.getContributionCalendar("octocat")).rejects.toThrow(
      "maximum allowed size",
    );
  });
});
