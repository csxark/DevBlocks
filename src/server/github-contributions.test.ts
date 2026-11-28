import { describe, expect, it, vi } from "vitest";
import { handleGithubContributionRequest } from "./github-contributions";

const env = {
  GITHUB_APP_CLIENT_ID: "Iv1.public-client-id",
  GITHUB_APP_CLIENT_SECRET: "server-side-client-secret",
  GITHUB_APP_REDIRECT_URI: "https://devblocks.test/api/github/auth/callback",
  GITHUB_APP_SESSION_SECRET: "a-session-encryption-secret-that-is-long-enough",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

describe("server-side GitHub contribution authorization", () => {
  it("keeps OAuth disabled when secure server configuration is missing", async () => {
    const status = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/status"),
      {},
    );
    expect(await status?.json()).toEqual({ enabled: false, connected: false });

    const start = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/start"),
      {},
    );
    expect(start?.status).toBe(503);
  });

  it("uses state and PKCE, keeps tokens in an encrypted HttpOnly cookie, and fetches only the authorized account", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://github.com/login/oauth/access_token")
        return json({
          access_token: "ghu_server_only_access_token",
          expires_in: 28800,
          refresh_token: "ghr_refresh_token",
          refresh_token_expires_in: 15897600,
        });
      if (url === "https://api.github.com/user") {
        expect((init?.headers as Record<string, string>)["Authorization"]).toBe(
          "Bearer ghu_server_only_access_token",
        );
        return json({ login: "octocat" });
      }
      if (url === "https://api.github.com/graphql") {
        expect((init?.headers as Record<string, string>)["Authorization"]).toBe(
          "Bearer ghu_server_only_access_token",
        );
        return json({
          data: {
            user: {
              login: "octocat",
              contributionsCollection: {
                contributionCalendar: {
                  totalContributions: 1,
                  weeks: [
                    {
                      firstDay: "2026-01-04",
                      contributionDays: [
                        {
                          date: "2026-01-04",
                          contributionCount: 1,
                          contributionLevel: "FIRST_QUARTILE",
                          weekday: 0,
                        },
                      ],
                    },
                  ],
                },
                totalCommitContributions: 1,
                totalIssueContributions: 0,
                totalPullRequestContributions: 0,
              },
            },
            rateLimit: { limit: 5000, remaining: 4999, resetAt: "2026-01-01T00:00:00Z", cost: 1 },
          },
        });
      }
      throw new Error(`Unexpected request: ${url}`);
    }) as unknown as typeof fetch;

    const start = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/start"),
      env,
      fetcher,
    );
    expect(start?.status).toBe(302);
    const authorize = new URL(start!.headers.get("location")!);
    expect(authorize.origin).toBe("https://github.com");
    expect(authorize.searchParams.get("code_challenge_method")).toBe("S256");
    expect(authorize.searchParams.get("scope")).toBe("offline_access");
    const flowCookie = start!.headers
      .get("set-cookie")!
      .match(/(__Secure-devblocks_github_flow=[^;]+)/)![1]!;

    const callbackUrl = new URL("https://devblocks.test/api/github/auth/callback");
    callbackUrl.searchParams.set("state", authorize.searchParams.get("state")!);
    callbackUrl.searchParams.set("code", "one-time-code");
    const callback = await handleGithubContributionRequest(
      new Request(callbackUrl, { headers: { cookie: flowCookie } }),
      env,
      fetcher,
    );
    expect(callback?.status).toBe(302);
    expect(callback?.headers.get("location")).toContain("github-contributions=connected");
    const sessionCookie = callback!.headers
      .get("set-cookie")!
      .match(/(__Secure-devblocks_github_session=[^;]+)/)![1]!;
    expect(sessionCookie).not.toContain("ghu_server_only_access_token");

    const status = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/status", {
        headers: { cookie: sessionCookie },
      }),
      env,
      fetcher,
    );
    expect(await status?.json()).toEqual({ enabled: true, connected: true, username: "octocat" });

    const contributions = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/contributions", {
        headers: { cookie: sessionCookie },
      }),
      env,
      fetcher,
    );
    expect(await contributions?.json()).toMatchObject({
      calendar: {
        source: "github",
        username: "octocat",
        totalContributions: 1,
        totalCommits: 1,
        weeks: [{ days: [{ level: 1, count: 1 }] }],
      },
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("rejects state mismatches and cross-origin disconnect requests", async () => {
    const fetcher = vi.fn();
    const start = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/start"),
      env,
      fetcher as unknown as typeof fetch,
    );
    const flowCookie = start!.headers
      .get("set-cookie")!
      .match(/(__Secure-devblocks_github_flow=[^;]+)/)![1]!;
    const rejected = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/callback?state=wrong&code=code", {
        headers: { cookie: flowCookie },
      }),
      env,
      fetcher as unknown as typeof fetch,
    );
    expect(rejected?.headers.get("location")).toContain("github-contributions=failed");
    expect(fetcher).not.toHaveBeenCalled();

    const disconnect = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/disconnect", {
        method: "POST",
        headers: { origin: "https://attacker.test" },
      }),
      env,
    );
    expect(disconnect?.status).toBe(403);
  });
});
