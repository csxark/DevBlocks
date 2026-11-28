import {
  createGithubGraphqlContributionProvider,
  GITHUB_API_VERSION,
  GithubContributionError,
  type GithubContributionCalendar,
  type GithubContributionRateLimit,
} from "@devblocks/github";

type GithubEnvironment = Record<string, unknown>;
type AppConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: URL;
  sessionSecret: string;
};
type FlowState = { state: string; verifier: string; createdAt: number };
type GithubSession = {
  login: string;
  accessToken: string;
  accessExpiresAt?: number;
  refreshToken?: string;
  refreshExpiresAt?: number;
  createdAt: number;
};
type TokenResponse = {
  access_token: string;
  expires_in?: number;
  refresh_token?: string;
  refresh_token_expires_in?: number;
};

const FLOW_COOKIE_TTL_SECONDS = 10 * 60;
const SESSION_COOKIE_MAX_SECONDS = 30 * 24 * 60 * 60;
const contributionCache = new Map<
  string,
  { calendar: GithubContributionCalendar; rateLimit: GithubContributionRateLimit; storedAt: number }
>();
const contributionPending = new Map<
  string,
  Promise<{
    calendar: GithubContributionCalendar;
    rateLimit: GithubContributionRateLimit;
  }>
>();

function envString(env: GithubEnvironment, key: string): string | undefined {
  const value = env[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function appConfig(env: unknown): AppConfig | undefined {
  if (!env || typeof env !== "object") return undefined;
  const values = env as GithubEnvironment;
  const clientId = envString(values, "GITHUB_APP_CLIENT_ID");
  const clientSecret = envString(values, "GITHUB_APP_CLIENT_SECRET");
  const redirect = envString(values, "GITHUB_APP_REDIRECT_URI");
  const sessionSecret = envString(values, "GITHUB_APP_SESSION_SECRET");
  if (!clientId || !clientSecret || !redirect || !sessionSecret || sessionSecret.length < 32)
    return undefined;
  try {
    const redirectUri = new URL(redirect);
    if (
      !["https:", "http:"].includes(redirectUri.protocol) ||
      redirectUri.pathname !== "/api/github/auth/callback" ||
      redirectUri.search ||
      redirectUri.hash ||
      (redirectUri.protocol === "http:" &&
        !["localhost", "127.0.0.1"].includes(redirectUri.hostname))
    ) {
      return undefined;
    }
    return { clientId, clientSecret, redirectUri, sessionSecret };
  } catch {
    return undefined;
  }
}

function b64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeB64url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - (normalized.length % 4)) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function encryptionKey(secret: string): Promise<CryptoKey> {
  const material = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", material, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

async function seal(value: unknown, secret: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await encryptionKey(secret),
    new TextEncoder().encode(JSON.stringify(value)),
  );
  const result = new Uint8Array(iv.length + encrypted.byteLength);
  result.set(iv);
  result.set(new Uint8Array(encrypted), iv.length);
  return b64url(result);
}

async function open<T>(value: string | undefined, secret: string): Promise<T | undefined> {
  if (!value) return undefined;
  try {
    const bytes = decodeB64url(value);
    if (bytes.length < 29) return undefined;
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes.slice(0, 12) },
      await encryptionKey(secret),
      bytes.slice(12),
    );
    return JSON.parse(new TextDecoder().decode(plaintext)) as T;
  } catch {
    return undefined;
  }
}

function cookieValue(request: Request, name: string): string | undefined {
  const cookies = request.headers.get("cookie")?.split(";") ?? [];
  for (const cookie of cookies) {
    const separator = cookie.indexOf("=");
    if (separator > 0 && cookie.slice(0, separator).trim() === name)
      return cookie.slice(separator + 1).trim();
  }
  return undefined;
}

function secureCookie(request: Request): boolean {
  return new URL(request.url).protocol === "https:";
}

function cookieName(request: Request, kind: "flow" | "session"): string {
  const prefix = secureCookie(request) ? "__Secure-devblocks_github_" : "devblocks_github_";
  return `${prefix}${kind}`;
}

function cookieHeader(
  request: Request,
  kind: "flow" | "session",
  value: string,
  maxAge: number,
): string {
  const path = kind === "flow" ? "/api/github/auth/callback" : "/api/github";
  return `${cookieName(request, kind)}=${value}; Path=${path}; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secureCookie(request) ? "; Secure" : ""}`;
}

function jsonResponse(data: unknown, status = 200, headers?: HeadersInit): Response {
  const responseHeaders = new Headers(headers);
  responseHeaders.set("content-type", "application/json; charset=utf-8");
  responseHeaders.set("cache-control", "private, no-store");
  return new Response(JSON.stringify(data), { status, headers: responseHeaders });
}

function redirectResponse(request: Request, destination: string, cookies: string[] = []): Response {
  const headers = new Headers({ location: new URL(destination, request.url).toString() });
  headers.set("cache-control", "no-store");
  headers.set("referrer-policy", "no-referrer");
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return new Response(null, { status: 302, headers });
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

function randomVerifier(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(32)));
}

async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return b64url(new Uint8Array(digest));
}

function parseTokenResponse(value: unknown): TokenResponse | undefined {
  if (!value || typeof value !== "object") return undefined;
  const response = value as Record<string, unknown>;
  if (
    typeof response["access_token"] !== "string" ||
    response["access_token"].length < 10 ||
    response["access_token"].length > 4096
  )
    return undefined;
  if (
    response["expires_in"] !== undefined &&
    (typeof response["expires_in"] !== "number" ||
      !Number.isSafeInteger(response["expires_in"]) ||
      response["expires_in"] <= 0)
  )
    return undefined;
  if (
    response["refresh_token"] !== undefined &&
    (typeof response["refresh_token"] !== "string" ||
      !response["refresh_token"].length ||
      response["refresh_token"].length > 4096)
  )
    return undefined;
  if (
    response["refresh_token_expires_in"] !== undefined &&
    (typeof response["refresh_token_expires_in"] !== "number" ||
      !Number.isSafeInteger(response["refresh_token_expires_in"]) ||
      response["refresh_token_expires_in"] <= 0)
  )
    return undefined;
  return {
    access_token: response["access_token"],
    ...(typeof response["expires_in"] === "number" ? { expires_in: response["expires_in"] } : {}),
    ...(typeof response["refresh_token"] === "string"
      ? { refresh_token: response["refresh_token"] }
      : {}),
    ...(typeof response["refresh_token_expires_in"] === "number"
      ? { refresh_token_expires_in: response["refresh_token_expires_in"] }
      : {}),
  };
}

async function exchangeCode(
  fetcher: typeof fetch,
  config: AppConfig,
  code: string,
  verifier: string,
): Promise<TokenResponse | undefined> {
  let response: Response;
  try {
    response = await fetcher("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: config.redirectUri.toString(),
        code_verifier: verifier,
      }),
    });
  } catch {
    return undefined;
  }
  if (!response.ok) return undefined;
  try {
    return parseTokenResponse(await response.json());
  } catch {
    return undefined;
  }
}

async function fetchLogin(fetcher: typeof fetch, token: string): Promise<string | undefined> {
  try {
    const response = await fetcher("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
      },
    });
    if (!response.ok) return undefined;
    const body: unknown = await response.json();
    if (!body || typeof body !== "object") return undefined;
    const login = (body as Record<string, unknown>)["login"];
    return typeof login === "string" &&
      /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(login)
      ? login
      : undefined;
  } catch {
    return undefined;
  }
}

async function readSession(
  request: Request,
  config: AppConfig,
): Promise<GithubSession | undefined> {
  const session = await open<GithubSession>(
    cookieValue(request, cookieName(request, "session")),
    config.sessionSecret,
  );
  if (
    !session ||
    typeof session.login !== "string" ||
    typeof session.accessToken !== "string" ||
    typeof session.createdAt !== "number" ||
    (session.refreshExpiresAt !== undefined && session.refreshExpiresAt <= Date.now()) ||
    (session.accessExpiresAt !== undefined &&
      session.accessExpiresAt <= Date.now() &&
      !session.refreshToken)
  ) {
    return undefined;
  }
  return session;
}

async function refreshSession(
  fetcher: typeof fetch,
  config: AppConfig,
  session: GithubSession,
): Promise<GithubSession | undefined> {
  if (!session.refreshToken) return undefined;
  try {
    const response = await fetcher("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        grant_type: "refresh_token",
        refresh_token: session.refreshToken,
      }),
    });
    if (!response.ok) return undefined;
    const token = parseTokenResponse(await response.json());
    if (!token) return undefined;
    const now = Date.now();
    return {
      login: session.login,
      accessToken: token.access_token,
      ...(token.expires_in ? { accessExpiresAt: now + token.expires_in * 1000 } : {}),
      ...((token.refresh_token ?? session.refreshToken)
        ? { refreshToken: token.refresh_token ?? session.refreshToken }
        : {}),
      ...(token.refresh_token_expires_in
        ? { refreshExpiresAt: now + token.refresh_token_expires_in * 1000 }
        : session.refreshExpiresAt !== undefined
          ? { refreshExpiresAt: session.refreshExpiresAt }
          : {}),
      createdAt: session.createdAt,
    };
  } catch {
    return undefined;
  }
}

function sessionCookieMaxAge(session: GithubSession): number {
  if (session.refreshExpiresAt !== undefined)
    return Math.max(
      0,
      Math.min(
        SESSION_COOKIE_MAX_SECONDS,
        Math.floor((session.refreshExpiresAt - Date.now()) / 1000),
      ),
    );
  if (session.accessExpiresAt !== undefined)
    return Math.max(
      0,
      Math.min(
        SESSION_COOKIE_MAX_SECONDS,
        Math.floor((session.accessExpiresAt - Date.now()) / 1000),
      ),
    );
  return 8 * 60 * 60;
}

const contributionCacheOptions = {
  cache: contributionCache,
  pending: contributionPending,
};

export async function handleGithubContributionRequest(
  request: Request,
  env: unknown,
  fetcher: typeof fetch = fetch,
): Promise<Response | undefined> {
  const url = new URL(request.url);
  const path = url.pathname;
  const isKnownPath =
    path === "/api/github/auth/status" ||
    path === "/api/github/auth/start" ||
    path === "/api/github/auth/callback" ||
    path === "/api/github/auth/disconnect" ||
    path === "/api/github/contributions";
  if (!isKnownPath) return undefined;

  const config = appConfig(env);
  if (path === "/api/github/auth/status" && request.method === "GET") {
    const session = config ? await readSession(request, config) : undefined;
    return jsonResponse({
      enabled: !!config,
      connected: !!session,
      ...(session ? { username: session.login } : {}),
    });
  }
  if (path === "/api/github/auth/start" && request.method === "GET") {
    if (!config || config.redirectUri.origin !== url.origin)
      return jsonResponse(
        { error: "GitHub contribution authorization is not configured on this server." },
        503,
      );
    const state = randomVerifier();
    const verifier = randomVerifier();
    const payload: FlowState = { state, verifier, createdAt: Date.now() };
    const encryptedFlow = await seal(payload, config.sessionSecret);
    const authorize = new URL("https://github.com/login/oauth/authorize");
    authorize.searchParams.set("client_id", config.clientId);
    authorize.searchParams.set("redirect_uri", config.redirectUri.toString());
    authorize.searchParams.set("state", state);
    authorize.searchParams.set("code_challenge", await pkceChallenge(verifier));
    authorize.searchParams.set("code_challenge_method", "S256");
    authorize.searchParams.set("scope", "offline_access");
    return redirectResponse(request, authorize.toString(), [
      cookieHeader(request, "flow", encryptedFlow, FLOW_COOKIE_TTL_SECONDS),
    ]);
  }
  if (path === "/api/github/auth/callback" && request.method === "GET") {
    const flowCookie = cookieName(request, "flow");
    const clearFlow = cookieHeader(request, "flow", "", 0);
    if (!config || config.redirectUri.origin !== url.origin)
      return redirectResponse(request, "/profile?github-contributions=unavailable", [clearFlow]);
    const flow = await open<FlowState>(cookieValue(request, flowCookie), config.sessionSecret);
    const state = url.searchParams.get("state");
    const code = url.searchParams.get("code");
    if (
      !flow ||
      Date.now() - flow.createdAt > FLOW_COOKIE_TTL_SECONDS * 1000 ||
      typeof flow.state !== "string" ||
      typeof flow.verifier !== "string" ||
      state !== flow.state ||
      !code ||
      code.length > 2048 ||
      url.searchParams.has("error")
    ) {
      return redirectResponse(request, "/profile?github-contributions=failed", [clearFlow]);
    }
    const token = await exchangeCode(fetcher, config, code, flow.verifier);
    const login = token ? await fetchLogin(fetcher, token.access_token) : undefined;
    if (!token || !login)
      return redirectResponse(request, "/profile?github-contributions=failed", [clearFlow]);
    const now = Date.now();
    const session: GithubSession = {
      login,
      accessToken: token.access_token,
      ...(token.expires_in ? { accessExpiresAt: now + token.expires_in * 1000 } : {}),
      ...(token.refresh_token ? { refreshToken: token.refresh_token } : {}),
      ...(token.refresh_token_expires_in
        ? { refreshExpiresAt: now + token.refresh_token_expires_in * 1000 }
        : {}),
      createdAt: now,
    };
    const encryptedSession = await seal(session, config.sessionSecret);
    const sessionCookie = cookieHeader(
      request,
      "session",
      encryptedSession,
      sessionCookieMaxAge(session),
    );
    return redirectResponse(request, "/profile?github-contributions=connected", [
      clearFlow,
      sessionCookie,
    ]);
  }
  if (path === "/api/github/auth/disconnect" && request.method === "POST") {
    if (!sameOrigin(request)) return jsonResponse({ error: "Cross-origin request rejected." }, 403);
    return jsonResponse({ ok: true }, 200, {
      "set-cookie": cookieHeader(request, "session", "", 0),
    });
  }
  if (path === "/api/github/contributions" && request.method === "GET") {
    if (!config)
      return jsonResponse({ error: "GitHub contribution authorization is not configured." }, 503);
    let session = await readSession(request, config);
    if (!session) return jsonResponse({ error: "Connect GitHub to load contribution data." }, 401);
    let refreshed = false;
    if (session.accessExpiresAt !== undefined && session.accessExpiresAt <= Date.now() + 60_000) {
      const next = await refreshSession(fetcher, config, session);
      if (!next)
        return jsonResponse({ error: "GitHub authorization expired. Reconnect to continue." }, 401);
      session = next;
      refreshed = true;
    }
    const provider = createGithubGraphqlContributionProvider({
      token: session.accessToken,
      fetch: fetcher,
      ...contributionCacheOptions,
    });
    try {
      const result = await provider.getContributionCalendar(session.login, {
        ...(url.searchParams.get("from") ? { from: url.searchParams.get("from")! } : {}),
        ...(url.searchParams.get("to") ? { to: url.searchParams.get("to")! } : {}),
      });
      const headers = new Headers();
      headers.set("content-type", "application/json; charset=utf-8");
      headers.set("cache-control", "private, no-store");
      if (refreshed) {
        headers.append(
          "set-cookie",
          cookieHeader(
            request,
            "session",
            await seal(session, config.sessionSecret),
            sessionCookieMaxAge(session),
          ),
        );
      }
      return new Response(
        JSON.stringify({ calendar: result.calendar, rateLimit: result.rateLimit }),
        { status: 200, headers },
      );
    } catch (error) {
      if (error instanceof GithubContributionError) {
        const status =
          error.status === 401
            ? 401
            : error.status === 403 || error.status === 429
              ? error.status
              : 502;
        return jsonResponse({ error: error.message, rateLimit: error.rateLimit }, status);
      }
      return jsonResponse({ error: "Contribution data could not be loaded." }, 502);
    }
  }

  if (request.method !== "GET" && request.method !== "POST")
    return jsonResponse({ error: "Method not allowed." }, 405, { allow: "GET, POST" });
  return jsonResponse({ error: "Method not allowed." }, 405, {
    allow: path.endsWith("disconnect") ? "POST" : "GET",
  });
}
