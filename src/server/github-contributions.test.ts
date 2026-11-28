import { describe, expect, it, vi } from "vitest";
import { handleGithubContributionRequest } from "./github-contributions";

type Stored = { value: string; expiresAt: number };
type Lock = { owner: string; expiresAt: number };
type Entry = { value: Stored | undefined; lock: Lock | undefined };

class MemoryAuthStoreNamespace {
  private readonly entries = new Map<string, Entry>();

  idFromName(name: string): string {
    return name;
  }

  get(id: unknown) {
    const key = String(id);
    return {
      fetch: async (request: Request): Promise<Response> => {
        const path = new URL(request.url).pathname;
        const entry = this.entries.get(key) ?? { value: undefined, lock: undefined };
        this.entries.set(key, entry);
        if (path === "/flow" && request.method === "PUT") {
          entry.value = (await request.json()) as Stored;
          return new Response(null, { status: 204 });
        }
        if (path === "/flow" && request.method === "GET") {
          if (!entry.value || entry.value.expiresAt <= Date.now()) {
            entry.value = undefined;
            return new Response(null, { status: 404 });
          }
          return Response.json({ value: entry.value.value });
        }
        if (path === "/flow" && request.method === "POST") {
          const body = (await request.json()) as { expected: string };
          if (!entry.value || entry.value.value !== body.expected) {
            return new Response(null, { status: 404 });
          }
          const value = entry.value.value;
          entry.value = undefined;
          return Response.json({ value });
        }
        if (path === "/session" && request.method === "PUT") {
          entry.value = (await request.json()) as Stored;
          return new Response(null, { status: 204 });
        }
        if (path === "/session" && request.method === "GET") {
          if (!entry.value || entry.value.expiresAt <= Date.now()) {
            entry.value = undefined;
            return new Response(null, { status: 404 });
          }
          return Response.json({ value: entry.value.value });
        }
        if (path === "/session" && request.method === "DELETE") {
          entry.value = undefined;
          entry.lock = undefined;
          return new Response(null, { status: 204 });
        }
        if (path === "/session/lock" && request.method === "POST") {
          const body = (await request.json()) as Lock;
          if (entry.lock && entry.lock.expiresAt > Date.now())
            return Response.json({ acquired: false });
          entry.lock = body;
          return Response.json({ acquired: true });
        }
        if (path === "/session/lock" && request.method === "DELETE") {
          const body = (await request.json()) as { owner: string };
          if (entry.lock?.owner === body.owner) entry.lock = undefined;
          return Response.json({ released: true });
        }
        return new Response(null, { status: 404 });
      },
    };
  }

  expireFlow(id: string): void {
    const entry = this.entries.get(`flow:${id}`);
    if (entry?.value) entry.value.expiresAt = Date.now() - 1;
  }
}

const authStore = new MemoryAuthStoreNamespace();
const env = {
  GITHUB_APP_CLIENT_ID: "Iv1.public-client-id",
  GITHUB_APP_CLIENT_SECRET: "server-side-client-secret",
  GITHUB_APP_REDIRECT_URI: "https://devblocks.test/api/github/auth/callback",
  GITHUB_APP_SESSION_SECRET: "a-session-encryption-secret-that-is-long-enough-123",
  GITHUB_AUTH_STORE: authStore,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

function cookiePair(response: Response, kind: "flow" | "session"): string {
  const name = `__Host-devblocks_github_${kind}`;
  const cookie = response.headers.get("set-cookie")?.match(new RegExp(`${name}=[^;]+`))?.[0];
  if (!cookie) throw new Error(`Missing ${kind} cookie.`);
  return cookie;
}

function cookieId(pair: string): string {
  return pair.slice(pair.indexOf("=") + 1);
}

function makeFetcher(
  username: string,
  options: {
    expiredAccess?: boolean;
    refreshFailure?: "invalid" | "unavailable";
    revocationFailure?: boolean;
  } = {},
) {
  const refreshTokens: string[] = [];
  const graphTokens: string[] = [];
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    if (url === "https://github.com/login/oauth/access_token") {
      const body = JSON.parse(String(init?.body)) as Record<string, string>;
      if (body["grant_type"] === "refresh_token") {
        refreshTokens.push(body["refresh_token"] ?? "");
        if (options.refreshFailure === "invalid")
          return json({ error: "refresh_token_expired" }, 401);
        if (options.refreshFailure === "unavailable")
          return json({ error: "temporarily_unavailable" }, 503);
        return json({
          access_token: "ghu_rotated_access_token",
          expires_in: 28800,
          refresh_token: "ghr_rotated_refresh_token",
          refresh_token_expires_in: 15897600,
        });
      }
      if (body["code"] === "reject-pkce") return json({ error: "bad_verification_code" }, 401);
      return json({
        access_token: "ghu_server_only_access_token",
        expires_in: options.expiredAccess ? 1 : 28800,
        refresh_token: "ghr_refresh_token",
        refresh_token_expires_in: 15897600,
      });
    }
    if (url === "https://api.github.com/user") {
      expect((init?.headers as Record<string, string>)["Authorization"]).toMatch(/^Bearer ghu_/);
      expect((init?.headers as Record<string, string>)["X-GitHub-Api-Version"]).toBeTruthy();
      return json({ login: username });
    }
    if (url === "https://api.github.com/graphql") {
      graphTokens.push((init?.headers as Record<string, string>)["Authorization"] ?? "");
      return json({
        data: {
          user: {
            login: username,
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
    if (url.endsWith("/grant") && init?.method === "DELETE") {
      expect((init.headers as Record<string, string>)["Authorization"]).toBe(
        `Basic ${btoa(`${env.GITHUB_APP_CLIENT_ID}:${env.GITHUB_APP_CLIENT_SECRET}`)}`,
      );
      expect(JSON.parse(String(init.body))).toEqual({
        access_token: "ghu_server_only_access_token",
      });
      if (options.revocationFailure) return json({ error: "temporarily_unavailable" }, 503);
      return new Response(null, { status: 204 });
    }
    throw new Error(`Unexpected request: ${url}`);
  }) as typeof fetch;
  return { fetcher, refreshTokens, graphTokens };
}

async function authorize(
  fetcher: typeof fetch,
  requestOrigin = "https://devblocks.test",
  sessionCookie?: string,
): Promise<{ sessionCookie: string; flowCookie: string; state: string; challenge: string }> {
  const start = await handleGithubContributionRequest(
    new Request(`${requestOrigin}/api/github/auth/start`, {
      ...(sessionCookie ? { headers: { cookie: sessionCookie } } : {}),
    }),
    env,
    fetcher,
  );
  if (!start) throw new Error("OAuth start was not handled.");
  const location = start.headers.get("location");
  if (!location) throw new Error(`OAuth start failed (${start.status}): ${await start.text()}`);
  const authorizeUrl = new URL(location);
  const flowCookie = cookiePair(start, "flow");
  return {
    flowCookie,
    sessionCookie: "",
    state: authorizeUrl.searchParams.get("state") ?? "",
    challenge: authorizeUrl.searchParams.get("code_challenge") ?? "",
  };
}

async function completeAuthorization(
  fetcher: typeof fetch,
  flow: { flowCookie: string; state: string },
  code = "one-time-code",
): Promise<Response> {
  const callbackUrl = new URL("https://devblocks.test/api/github/auth/callback");
  callbackUrl.searchParams.set("state", flow.state);
  callbackUrl.searchParams.set("code", code);
  const callback = await handleGithubContributionRequest(
    new Request(callbackUrl, { headers: { cookie: flow.flowCookie } }),
    env,
    fetcher,
  );
  if (!callback) throw new Error("OAuth callback was not handled.");
  return callback;
}

describe("server-side GitHub contribution authorization", () => {
  it("reports all explicit configuration availability states without affecting public REST", async () => {
    const url = "https://devblocks.test/api/github/auth/status";
    const unconfigured = await handleGithubContributionRequest(new Request(url), {});
    expect(await unconfigured?.json()).toEqual({
      availability: "unconfigured",
      enabled: false,
      connected: false,
    });

    const invalid = await handleGithubContributionRequest(new Request(url), {
      GITHUB_APP_CLIENT_ID: env.GITHUB_APP_CLIENT_ID,
    });
    expect(await invalid?.json()).toMatchObject({ availability: "invalid", enabled: false });

    const noStore = await handleGithubContributionRequest(new Request(url), {
      ...env,
      GITHUB_AUTH_STORE: undefined,
    });
    expect(await noStore?.json()).toMatchObject({
      availability: "temporarily-unavailable",
      enabled: false,
    });

    const wrongOrigin = await handleGithubContributionRequest(
      new Request("https://attacker.test/api/github/auth/status"),
      env,
    );
    expect(await wrongOrigin?.json()).toMatchObject({ availability: "invalid" });
  });

  it("uses single-use state, PKCE S256, opaque cookies, and only the authorized account", async () => {
    const { fetcher } = makeFetcher("octocat");
    const flow = await authorize(fetcher);
    expect(flow.challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const authorizeResponse = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/start"),
      env,
      vi.fn() as unknown as typeof fetch,
    );
    const authorizeUrl = new URL(authorizeResponse?.headers.get("location") ?? "");
    expect(authorizeUrl.origin).toBe("https://github.com");
    expect(authorizeUrl.searchParams.get("code_challenge_method")).toBe("S256");
    expect(authorizeUrl.searchParams.get("scope")).toBe("offline_access");
    expect(authorizeResponse?.headers.get("set-cookie")).toContain(
      "Path=/; Max-Age=600; HttpOnly; SameSite=Lax; Secure",
    );

    const callback = await completeAuthorization(fetcher, flow);
    expect(callback.status).toBe(302);
    expect(callback.headers.get("location")).toBe(
      "https://devblocks.test/profile?github-contributions=connected",
    );
    const sessionCookie = cookiePair(callback, "session");
    expect(cookieId(sessionCookie)).not.toContain("ghu_server_only_access_token");
    expect(callback.headers.get("set-cookie")).toContain("HttpOnly; SameSite=Lax; Secure");

    const status = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/status", {
        headers: { cookie: sessionCookie },
      }),
      env,
      fetcher,
    );
    expect(await status?.json()).toEqual({
      availability: "configured",
      enabled: true,
      connected: true,
      username: "octocat",
    });

    const contributions = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/contributions", {
        headers: { cookie: sessionCookie },
      }),
      env,
      fetcher,
    );
    const body = await contributions?.text();
    expect(body).toContain('"username":"octocat"');
    expect(body).not.toContain("ghu_server_only_access_token");
    expect(body).not.toContain("ghr_refresh_token");
    expect(fetcher).toHaveBeenCalledTimes(3);

    const replay = await completeAuthorization(fetcher, flow);
    expect(replay.headers.get("location")).toContain("github-contributions=failed");
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("rejects state mismatches without consuming the pending state and rejects expired state", async () => {
    const { fetcher } = makeFetcher("state-user");
    const flow = await authorize(fetcher);
    const wrong = await handleGithubContributionRequest(
      new Request(
        `https://devblocks.test/api/github/auth/callback?state=wrong&code=one-time-code`,
        { headers: { cookie: flow.flowCookie } },
      ),
      env,
      fetcher,
    );
    expect(wrong?.headers.get("location")).toContain("github-contributions=failed");
    expect(fetcher).not.toHaveBeenCalled();

    const expiredFlow = await authorize(fetcher);
    authStore.expireFlow(cookieId(expiredFlow.flowCookie));
    const expired = await completeAuthorization(fetcher, expiredFlow);
    expect(expired.headers.get("location")).toContain("github-contributions=failed");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("does not establish a session when GitHub rejects the PKCE verifier or code", async () => {
    const { fetcher } = makeFetcher("pkce-user");
    const flow = await authorize(fetcher);
    const rejected = await completeAuthorization(fetcher, flow, "reject-pkce");
    expect(rejected.headers.get("location")).toContain("github-contributions=failed");
    expect(rejected.headers.get("set-cookie")).not.toContain("devblocks_github_session=");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("rotates the session identifier when an already connected user reauthorizes", async () => {
    const { fetcher } = makeFetcher("rotated-session-user");
    const firstFlow = await authorize(fetcher);
    const firstCallback = await completeAuthorization(fetcher, firstFlow);
    const firstSessionCookie = cookiePair(firstCallback, "session");

    const secondFlow = await authorize(fetcher, "https://devblocks.test", firstSessionCookie);
    const secondCallback = await completeAuthorization(fetcher, secondFlow);
    const secondSessionCookie = cookiePair(secondCallback, "session");
    expect(cookieId(secondSessionCookie)).not.toBe(cookieId(firstSessionCookie));

    const oldStatus = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/status", {
        headers: { cookie: firstSessionCookie },
      }),
      env,
      fetcher,
    );
    const newStatus = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/status", {
        headers: { cookie: secondSessionCookie },
      }),
      env,
      fetcher,
    );
    expect(await oldStatus?.json()).toMatchObject({ connected: false });
    expect(await newStatus?.json()).toMatchObject({ connected: true });
  });

  it("rotates refresh tokens once for concurrent requests and never leaks them", async () => {
    const { fetcher, refreshTokens, graphTokens } = makeFetcher("refresh-user", {
      expiredAccess: true,
    });
    const flow = await authorize(fetcher);
    const callback = await completeAuthorization(fetcher, flow);
    const sessionCookie = cookiePair(callback, "session");
    const request = () =>
      handleGithubContributionRequest(
        new Request("https://devblocks.test/api/github/contributions", {
          headers: { cookie: sessionCookie },
        }),
        env,
        fetcher,
      );
    const [first, second] = await Promise.all([request(), request()]);
    expect(first?.status).toBe(200);
    expect(second?.status).toBe(200);
    expect(refreshTokens).toEqual(["ghr_refresh_token"]);
    expect(graphTokens).toEqual(["Bearer ghu_rotated_access_token"]);
    expect(await first?.text()).not.toContain("ghu_rotated_access_token");
  });

  it("expires a session after an invalid refresh token but preserves it on transient failures", async () => {
    for (const [failure, expectedStatus] of [
      ["invalid", 401],
      ["unavailable", 503],
    ] as const) {
      const { fetcher } = makeFetcher(`refresh-${failure}-user`, {
        expiredAccess: true,
        refreshFailure: failure,
      });
      const flow = await authorize(fetcher);
      const callback = await completeAuthorization(fetcher, flow);
      const sessionCookie = cookiePair(callback, "session");
      const contributionResponse = await handleGithubContributionRequest(
        new Request("https://devblocks.test/api/github/contributions", {
          headers: { cookie: sessionCookie },
        }),
        env,
        fetcher,
      );
      expect(contributionResponse?.status).toBe(expectedStatus);
      expect(await contributionResponse?.text()).not.toContain("ghr_refresh_token");

      const status = await handleGithubContributionRequest(
        new Request("https://devblocks.test/api/github/auth/status", {
          headers: { cookie: sessionCookie },
        }),
        env,
        fetcher,
      );
      expect(await status?.json()).toMatchObject({
        connected: failure === "unavailable",
      });
    }
  });

  it("invalidates the server session and revokes the GitHub App grant on same-origin disconnect", async () => {
    const { fetcher } = makeFetcher("disconnect-user");
    const flow = await authorize(fetcher);
    const callback = await completeAuthorization(fetcher, flow);
    const sessionCookie = cookiePair(callback, "session");
    const disconnect = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/disconnect", {
        method: "POST",
        headers: {
          cookie: sessionCookie,
          origin: "https://devblocks.test",
          "sec-fetch-site": "same-origin",
        },
      }),
      env,
      fetcher,
    );
    expect(await disconnect?.json()).toEqual({ disconnected: true, revoked: true });
    expect(disconnect?.headers.get("set-cookie")).toContain("Max-Age=0");

    const status = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/status", {
        headers: { cookie: sessionCookie },
      }),
      env,
      fetcher,
    );
    expect(await status?.json()).toMatchObject({ connected: false });
  });

  it("rejects cross-origin disconnect and fixed callback-origin mismatches", async () => {
    const disconnect = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/disconnect", {
        method: "POST",
        headers: { origin: "https://attacker.test" },
      }),
      env,
    );
    expect(disconnect?.status).toBe(403);

    const start = await handleGithubContributionRequest(
      new Request("https://attacker.test/api/github/auth/start"),
      env,
    );
    expect(start?.status).toBe(503);
    expect(await start?.json()).toMatchObject({ availability: "invalid" });

    const crossSite = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/disconnect", {
        method: "POST",
        headers: {
          origin: "https://devblocks.test",
          "sec-fetch-site": "cross-site",
        },
      }),
      env,
    );
    expect(crossSite?.status).toBe(403);
  });

  it("rejects invalid client credentials without creating a connected session", async () => {
    const { fetcher } = makeFetcher("credential-user");
    const flow = await authorize(fetcher);
    const badCredentials = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === "https://github.com/login/oauth/access_token")
        return json({ error: "incorrect_client_credentials" }, 401);
      throw new Error("Unexpected request.");
    }) as typeof fetch;
    const callback = await completeAuthorization(badCredentials, flow);
    expect(callback.headers.get("location")).toContain("github-contributions=failed");
    expect(callback.headers.get("set-cookie")).not.toContain("devblocks_github_session=");
  });

  it("keeps local disconnect effective when GitHub grant revocation fails", async () => {
    const { fetcher } = makeFetcher("revocation-failure-user", {
      revocationFailure: true,
    });
    const flow = await authorize(fetcher);
    const callback = await completeAuthorization(fetcher, flow);
    const sessionCookie = cookiePair(callback, "session");
    const disconnect = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/disconnect", {
        method: "POST",
        headers: {
          cookie: sessionCookie,
          origin: "https://devblocks.test",
          "sec-fetch-site": "same-origin",
        },
      }),
      env,
      fetcher,
    );
    const disconnectBody = await disconnect?.text();
    expect(JSON.parse(disconnectBody ?? "{}")).toMatchObject({
      disconnected: true,
      revoked: false,
      message: expect.stringContaining("GitHub settings"),
    });
    expect(disconnectBody).not.toContain("ghu_server_only_access_token");

    const status = await handleGithubContributionRequest(
      new Request("https://devblocks.test/api/github/auth/status", {
        headers: { cookie: sessionCookie },
      }),
      env,
      fetcher,
    );
    expect(await status?.json()).toMatchObject({ connected: false });
  });
});
