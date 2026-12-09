import { describe, expect, it, vi } from "vitest";
import { createGithubRestProvider, mergeGithubProfile } from "../src/index.ts";

const user = {
  login: "octocat",
  id: 1,
  html_url: "https://github.com/octocat",
  followers: 0,
  public_repos: 1,
};
const repo = {
  id: 2,
  name: "hello",
  full_name: "octocat/hello",
  html_url: "https://github.com/octocat/hello",
  language: "TypeScript",
  topics: ["demo"],
};
const response = (body: unknown, headers: Record<string, string> = {}, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

describe("GitHub REST provider", () => {
  it("validates and normalizes users and repositories using official headers", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect((init?.headers as Record<string, string>)["Accept"]).toBe(
        "application/vnd.github+json",
      );
      expect((init?.headers as Record<string, string>)["X-GitHub-Api-Version"]).toBe("2022-11-28");
      return String(input).includes("/repos?") ? response([repo]) : response(user);
    }) as unknown as typeof fetch;
    const provider = createGithubRestProvider({ fetch: fetcher });
    const profile = await provider.getUserProfile("octocat");
    expect(profile.data).toMatchObject({
      username: "octocat",
      followers: 0,
      publicRepositories: 1,
    });
    expect((await provider.getRepositories("octocat")).data[0]).toMatchObject({
      fullName: "octocat/hello",
      language: "TypeScript",
      topics: ["demo"],
    });
  });

  it("uses API pagination links and respects result limits", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) =>
      String(input).includes("page=1")
        ? response([repo], {
            link: '<https://api.github.com/users/octocat/repos?per_page=1&page=2>; rel="next"',
          })
        : response([{ ...repo, id: 3, name: "two", full_name: "octocat/two" }]),
    );
    const provider = createGithubRestProvider({ fetch: fetcher as unknown as typeof fetch });
    const result = await provider.getRepositories("octocat", { perPage: 1, maxResults: 2 });
    expect(result.data).toHaveLength(2);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("reports missing users and malformed payloads safely", async () => {
    const missing = createGithubRestProvider({
      fetch: (async () => response({}, {}, 404)) as typeof fetch,
    });
    await expect(missing.getUserProfile("octocat")).rejects.toMatchObject({ status: 404 });
    const invalid = createGithubRestProvider({
      fetch: (async () => response({ login: "bad" })) as typeof fetch,
    });
    await expect(invalid.getUserProfile("octocat")).rejects.toThrow("unexpected format");
    await expect(invalid.getUserProfile("bad--name")).rejects.toThrow("valid GitHub username");
  });

  it("normalizes explicit repository and delayed public activity endpoints", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/events/public"))
        return response([
          {
            id: "1",
            type: "PushEvent",
            created_at: "2026-11-28T00:00:00Z",
            repo: { name: "octocat/hello", url: "https://api.github.com/repos/octocat/hello" },
          },
        ]);
      return response({ ...repo, homepage: "octocat.dev", pushed_at: null });
    });
    const provider = createGithubRestProvider({ fetch: fetcher as unknown as typeof fetch });
    expect((await provider.getRepository("octocat", "hello")).data).toMatchObject({
      fullName: "octocat/hello",
      homepageUrl: "https://octocat.dev/",
      fork: false,
    });
    expect((await provider.getRecentPublicActivity("octocat")).data[0]).toMatchObject({
      type: "PushEvent",
      repository: "octocat/hello",
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("reports network failures and does not retry ordinary forbidden responses", async () => {
    const network = createGithubRestProvider({
      fetch: (async () => {
        throw new Error("offline");
      }) as typeof fetch,
    });
    await expect(network.getUserProfile("octocat")).rejects.toThrow(
      "Could not reach the GitHub API",
    );
    const sleep = vi.fn(async () => {});
    const forbidden = createGithubRestProvider({
      fetch: (async () =>
        response({ message: "Forbidden" }, { "x-ratelimit-remaining": "1" }, 403)) as typeof fetch,
      sleep,
    });
    await expect(forbidden.getUserProfile("octocat")).rejects.toMatchObject({ status: 403 });
    expect(sleep).not.toHaveBeenCalled();
  });

  it("sends conditional requests and reuses cached values after a 304", async () => {
    let call = 0;
    const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      call++;
      if (call === 1) return response(user, { etag: '"v1"' });
      expect((init?.headers as Record<string, string>)["If-None-Match"]).toBe('"v1"');
      return new Response(null, { status: 304 });
    });
    const provider = createGithubRestProvider({
      fetch: fetcher as unknown as typeof fetch,
      ttlMs: 0,
    });
    await provider.getUserProfile("octocat");
    expect((await provider.getUserProfile("octocat")).data.username).toBe("octocat");
  });

  it("uses stale cache while revalidating and refreshes the cached value", async () => {
    let now = 0;
    let calls = 0;
    const fetcher = vi.fn(async () =>
      response({ ...user, name: ++calls === 1 ? "Old name" : "New name" }),
    );
    const provider = createGithubRestProvider({
      fetch: fetcher as unknown as typeof fetch,
      ttlMs: 100,
      staleMs: 1000,
      now: () => now,
    });
    await provider.getUserProfile("octocat");
    now = 101;
    expect((await provider.getUserProfile("octocat")).cache).toBe("stale");
    await vi.waitFor(async () =>
      expect((await provider.getUserProfile("octocat")).data.displayName).toBe("New name"),
    );
  });

  it("backs off on a rate-limited response and rejects pagination links to other origins", async () => {
    const sleep = vi.fn(async () => {});
    let calls = 0;
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      calls++;
      if (calls === 1)
        return response(
          { message: "rate limited" },
          { "retry-after": "2", "x-ratelimit-remaining": "0" },
          429,
        );
      if (String(input).includes("/users/octocat/repos"))
        return response([repo], { link: '<https://attacker.example/page2>; rel="next"' });
      return response(user);
    });
    const provider = createGithubRestProvider({
      fetch: fetcher as unknown as typeof fetch,
      sleep,
      maxRateLimitRetries: 1,
    });
    await provider.getUserProfile("octocat");
    expect(sleep).toHaveBeenCalledWith(2000);
    expect((await provider.getRepositories("octocat")).data).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("exposes rate-limit headers when the retry budget is exhausted", async () => {
    const fetcher = vi.fn(async () =>
      response(
        { message: "rate limited" },
        {
          "x-ratelimit-limit": "60",
          "x-ratelimit-remaining": "0",
          "x-ratelimit-reset": "2000000000",
          "retry-after": "5",
        },
        429,
      ),
    );
    const provider = createGithubRestProvider({
      fetch: fetcher as unknown as typeof fetch,
      sleep: async () => {},
      maxRateLimitRetries: 0,
    });
    await expect(provider.getUserProfile("octocat")).rejects.toMatchObject({
      status: 429,
      rateLimit: {
        limit: 60,
        remaining: 0,
        resetAt: new Date(2_000_000_000_000).toISOString(),
        retryAfterSeconds: 5,
      },
    });
  });

  it("fails fast instead of stalling when x-ratelimit-reset is far in the future", async () => {
    const sleep = vi.fn(async () => {});
    const fetcher = vi.fn(async () =>
      response(
        { message: "rate limited" },
        {
          "x-ratelimit-limit": "60",
          "x-ratelimit-remaining": "0",
          "x-ratelimit-reset": "2000000000",
          "retry-after": "0",
        },
        429,
      ),
    );
    const provider = createGithubRestProvider({
      fetch: fetcher as unknown as typeof fetch,
      sleep,
    });
    await expect(provider.getUserProfile("octocat")).rejects.toMatchObject({
      status: 429,
      rateLimit: {
        limit: 60,
        remaining: 0,
        resetAt: new Date(2_000_000_000_000).toISOString(),
        retryAfterSeconds: 0,
      },
    });
    expect(sleep).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("clears cached responses when disconnected", async () => {
    const fetcher = vi.fn(async () => response(user));
    const provider = createGithubRestProvider({ fetch: fetcher as unknown as typeof fetch });
    await provider.getUserProfile("octocat");
    provider.clearCache();
    await provider.getUserProfile("octocat");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("does not overwrite manually managed fields during a source-aware merge", () => {
    const merged = mergeGithubProfile(
      { displayName: "My Name", bio: "", githubUrl: "" },
      {
        username: "octocat",
        userId: 1,
        profileUrl: "https://github.com/octocat",
        displayName: "Octocat",
        bio: "hi",
      },
      ["displayName", "bio", "githubUrl"],
      ["displayName"],
    );
    expect(merged).toMatchObject({
      displayName: "My Name",
      bio: "hi",
      githubUrl: "https://github.com/octocat",
    });
  });

  it("fetches live GET /rate_limit quota status and normalizes resources", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe("https://api.github.com/rate_limit");
      return response({
        resources: {
          core: { limit: 60, remaining: 58, reset: 1700000000, used: 2 },
          graphql: { limit: 5000, remaining: 5000, reset: 1700000000, used: 0 },
        },
      });
    });
    const provider = createGithubRestProvider({ fetch: fetcher as unknown as typeof fetch });
    const result = await provider.fetchRateLimit();
    expect(result.data.core).toMatchObject({ limit: 60, remaining: 58 });
    expect(result.data.graphql).toMatchObject({ limit: 5000, remaining: 5000 });
    expect(provider.getRateLimitStatus()).toMatchObject({ limit: 60, remaining: 58 });
  });

  it("enforces AbortController request timeout and maxResponseBytes caps", async () => {
    const slowFetch = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      });
    });
    const timedOutProvider = createGithubRestProvider({
      fetch: slowFetch as unknown as typeof fetch,
      timeoutMs: 15,
    });
    await expect(timedOutProvider.getUserProfile("octocat")).rejects.toThrow("timed out");

    const hugeFetch = vi.fn(async () => response({ ...user, bio: "x".repeat(500) }));
    const boundedProvider = createGithubRestProvider({
      fetch: hugeFetch as unknown as typeof fetch,
      maxResponseBytes: 120,
    });
    await expect(boundedProvider.getUserProfile("octocat")).rejects.toThrow("maximum allowed size");
  });
});
