import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  buildCommentMarker,
  formatEngagementMessage,
  isBotAccount,
  runCommunityEngagement,
} from "../../.github/scripts/community-engagement.mjs";

function makeGithubMock(
  opts: {
    priorItems?: Array<{ number?: number }>;
    rejectHistory?: boolean;
    commentPages?: Array<Array<{ body?: string }>>;
  } = {},
) {
  const priorItems = opts.priorItems ?? [];
  const commentPages = opts.commentPages ?? [[]];
  const createComment = vi.fn(
    async (_args: { owner: string; repo: string; issue_number: number; body: string }) => ({
      data: { id: 1 },
    }),
  );
  return {
    createComment,
    rest: {
      issues: {
        listForRepo: vi.fn(async () => {
          if (opts.rejectHistory) throw new Error("GitHub API unavailable");
          return { data: priorItems };
        }),
        listComments: vi.fn(async (args: Record<string, unknown>) => {
          const page = typeof args["page"] === "number" ? args["page"] : 1;
          return { data: commentPages[page - 1] ?? [] };
        }),
        createComment,
      },
    },
  };
}

describe("GitHub community engagement workflow logic", () => {
  it("welcomes a first-time issue author with actual username, CONTRIBUTING link, and marker", async () => {
    const github = makeGithubMock({ priorItems: [{ number: 12 }] });
    const res = await runCommunityEngagement({
      github,
      context: {
        eventName: "issues",
        serverUrl: "https://github.com",
        repo: { owner: "org", repo: "DevBlocks" },
        payload: {
          action: "opened",
          repository: { default_branch: "main" },
          issue: { number: 12, user: { login: "alice", id: 1001, type: "User" } },
        },
      },
    });
    expect(res).toMatchObject({ skipped: false, kind: "welcome-issue", history: "first-time" });
    expect(github.createComment).toHaveBeenCalledTimes(1);
    const body = github.createComment.mock.calls[0]?.[0]?.body ?? "";
    expect(body).toContain("Hello @alice,");
    expect(body).toContain("first issue in DevBlocks");
    expect(body).toContain("https://github.com/org/DevBlocks/blob/main/CONTRIBUTING.md");
    expect(body).toContain("<!-- devblocks:welcome:issue:12 -->");
  });

  it("welcomes a returning issue author", async () => {
    const github = makeGithubMock({ priorItems: [{ number: 2 }, { number: 19 }] });
    const res = await runCommunityEngagement({
      github,
      context: {
        eventName: "issues",
        repo: { owner: "org", repo: "DevBlocks" },
        payload: {
          action: "opened",
          issue: { number: 19, user: { login: "diana", id: 2048, type: "User" } },
        },
      },
    });
    expect(res).toMatchObject({ skipped: false, kind: "welcome-issue", history: "returning" });
    const body = github.createComment.mock.calls[0]?.[0]?.body ?? "";
    expect(body).toContain("Welcome back, @diana.");
    expect(body).toContain("<!-- devblocks:welcome:issue:19 -->");
  });

  it("welcomes both first-time and returning PR authors", async () => {
    const firstPrGithub = makeGithubMock({ priorItems: [{ number: 14 }] });
    const firstRes = await runCommunityEngagement({
      github: firstPrGithub,
      context: {
        eventName: "pull_request_target",
        repo: { owner: "org", repo: "DevBlocks" },
        payload: {
          action: "opened",
          pull_request: { number: 14, user: { login: "eve", id: 2001, type: "User" } },
        },
      },
    });
    expect(firstRes).toMatchObject({ skipped: false, kind: "welcome-pr", history: "first-time" });
    expect(firstPrGithub.createComment.mock.calls[0]?.[0]?.body ?? "").toContain(
      "Thank you for submitting your first pull request to DevBlocks.",
    );

    const returningGithub = makeGithubMock({ priorItems: [{ number: 3 }, { number: 15 }] });
    await runCommunityEngagement({
      github: returningGithub,
      context: {
        eventName: "pull_request_target",
        repo: { owner: "org", repo: "DevBlocks" },
        payload: {
          action: "opened",
          pull_request: { number: 15, user: { login: "bob", id: 2002, type: "User" } },
        },
      },
    });
    expect(returningGithub.createComment.mock.calls[0]?.[0]?.body ?? "").toContain(
      "Welcome back, @bob.",
    );
  });

  it("falls back to a neutral welcome when contributor history lookup fails", async () => {
    const failingHistoryGithub = makeGithubMock({ rejectHistory: true });
    const res = await runCommunityEngagement({
      github: failingHistoryGithub,
      context: {
        eventName: "issues",
        repo: { owner: "org", repo: "DevBlocks" },
        payload: {
          action: "opened",
          issue: { number: 33, user: { login: "frank", id: 3099, type: "User" } },
        },
      },
    });
    expect(res).toMatchObject({ skipped: false, kind: "welcome-issue", history: "unknown" });
    const body = failingHistoryGithub.createComment.mock.calls[0]?.[0]?.body ?? "";
    expect(body).toContain("Hello @frank,");
    expect(body).not.toContain("first issue");
    expect(body).not.toContain("Welcome back");
    expect(body).toContain("<!-- devblocks:welcome:issue:33 -->");
  });

  it("handles issue closures (completed vs not_planned) and PR closures (merged vs unmerged)", async () => {
    const normalIssueCloseGithub = makeGithubMock();
    await runCommunityEngagement({
      github: normalIssueCloseGithub,
      context: {
        eventName: "issues",
        repo: { owner: "org", repo: "DevBlocks" },
        payload: {
          action: "closed",
          issue: {
            number: 98,
            state_reason: "completed",
            user: { login: "grace", id: 4001, type: "User" },
          },
        },
      },
    });
    const closedMsg = normalIssueCloseGithub.createComment.mock.calls[0]?.[0]?.body ?? "";
    expect(closedMsg).toContain("Thank you, @grace, for taking the time to report this issue.");
    expect(closedMsg).not.toContain("released");
    expect(closedMsg).toContain("<!-- devblocks:closed:issue:98 -->");

    const notPlannedMsg = formatEngagementMessage({
      kind: "closed-issue",
      username: "dan",
      number: 99,
      stateReason: "not_planned",
    });
    expect(notPlannedMsg).toContain("Thank you, @dan");
    expect(notPlannedMsg).toContain("closed as not planned");
    expect(notPlannedMsg).toContain("<!-- devblocks:closed:issue:99 -->");

    const mergedPrGithub = makeGithubMock();
    await runCommunityEngagement({
      github: mergedPrGithub,
      context: {
        eventName: "pull_request_target",
        repo: { owner: "org", repo: "DevBlocks" },
        payload: {
          action: "closed",
          pull_request: {
            number: 15,
            merged: true,
            user: { login: "bob", id: 2002, type: "User" },
          },
        },
      },
    });
    const mergedMsg = mergedPrGithub.createComment.mock.calls[0]?.[0]?.body ?? "";
    expect(mergedMsg).toContain("Congratulations, @bob.");
    expect(mergedMsg).toContain("successfully merged into DevBlocks");
    expect(mergedMsg).toContain("<!-- devblocks:merged:pr:15 -->");

    const unmergedPrGithub = makeGithubMock();
    await runCommunityEngagement({
      github: unmergedPrGithub,
      context: {
        eventName: "pull_request_target",
        repo: { owner: "org", repo: "DevBlocks" },
        payload: {
          action: "closed",
          pull_request: {
            number: 16,
            merged: false,
            user: { login: "bob", id: 2002, type: "User" },
          },
        },
      },
    });
    const unmergedMsg = unmergedPrGithub.createComment.mock.calls[0]?.[0]?.body ?? "";
    expect(unmergedMsg).toContain("Although these changes were not merged");
    expect(unmergedMsg).toContain("<!-- devblocks:closed-unmerged:pr:16 -->");
  });

  it("prevents duplicate comments across paginated comment history and excludes bots", async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => ({ body: `Note ${i}` }));
    const dupGithub = makeGithubMock({
      commentPages: [page1, [{ body: `Greeting\n${buildCommentMarker("welcome-issue", 4)}` }]],
    });
    const dupRes = await runCommunityEngagement({
      github: dupGithub,
      context: {
        eventName: "issues",
        repo: { owner: "org", repo: "DevBlocks" },
        payload: {
          action: "opened",
          issue: { number: 4, user: { login: "carol", id: 3003, type: "User" } },
        },
      },
    });
    expect(dupRes).toMatchObject({ skipped: true, reason: "duplicate-marker" });
    expect(dupGithub.createComment).not.toHaveBeenCalled();

    expect(isBotAccount({ login: "dependabot[bot]", id: 4, type: "Bot" })).toBe(true);
    const botGithub = makeGithubMock();
    const botRes = await runCommunityEngagement({
      github: botGithub,
      context: {
        eventName: "pull_request_target",
        repo: { owner: "org", repo: "DevBlocks" },
        payload: {
          action: "opened",
          pull_request: { number: 5, user: { login: "dependabot[bot]", id: 4, type: "Bot" } },
        },
      },
    });
    expect(botRes).toMatchObject({ skipped: true, reason: "bot-or-missing-user" });
  });

  it("keeps pull_request_target workflow strictly scoped and free of fork head checkouts", () => {
    const workflow = readFileSync(
      path.resolve(__dirname, "../../.github/workflows/community-engagement.yml"),
      "utf8",
    );
    expect(workflow).toContain("persist-credentials: false");
    expect(workflow).not.toMatch(/head\.sha|head\.ref|pull_request\.head/);
    expect(workflow).not.toContain("npm install");
    expect(workflow).not.toContain("csxark");
  });
});
