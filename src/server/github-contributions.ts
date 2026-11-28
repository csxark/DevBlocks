import { z } from "zod";
import {
  createGithubGraphqlContributionProvider,
  GITHUB_API_VERSION,
  GithubContributionError,
  type GithubContributionCalendar,
  type GithubContributionRateLimit,
} from "@devblocks/github";

type GithubEnvironment = Record<string, unknown>;
type AuthStoreStub = { fetch(request: Request): Promise<Response> };
type AuthStoreBinding = {
  idFromName(name: string): unknown;
  get(id: unknown): AuthStoreStub;
};
type AppConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: URL;
  sessionSecret: string;
};
type FlowState = {
  state: string;
  verifier: string;
  createdAt: number;
  previousSessionId?: string;
};
type GithubSession = {
  login: string;
  accessToken: string;
  accessExpiresAt: number;
  refreshToken: string;
  refreshExpiresAt: number;
  createdAt: number;
};
type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token: string;
  refresh_token_expires_in: number;
};
type Availability = "unconfigured" | "configured" | "temporarily-unavailable" | "invalid";
type RuntimeConfig =
  | { availability: "unconfigured" | "invalid" | "temporarily-unavailable" }
  | { availability: "configured"; config: AppConfig; store: AuthStoreBinding };

const FLOW_COOKIE_TTL_SECONDS = 10 * 60;
const SESSION_COOKIE_MAX_SECONDS = 30 * 24 * 60 * 60;
const REFRESH_LOCK_SECONDS = 45;
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const CONTRIBUTION_DATE = /^\d{4}-\d{2}-\d{2}$/;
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

const flowStateSchema = z.object({
  state: z.string().regex(SESSION_ID_PATTERN),
  verifier: z.string().regex(SESSION_ID_PATTERN),
  createdAt: z.number().safe().positive(),
  previousSessionId: z.string().regex(SESSION_ID_PATTERN).optional(),
});
const githubSessionSchema = z.object({
  login: z.string().regex(/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/),
  accessToken: z.string().min(10).max(4096),
  accessExpiresAt: z.number().safe().positive(),
  refreshToken: z.string().min(1).max(4096),
  refreshExpiresAt: z.number().safe().positive(),
  createdAt: z.number().safe().positive(),
});
const tokenResponseSchema = z.object({
  access_token: z.string().min(10).max(4096),
  expires_in: z.number().int().positive(),
  refresh_token: z.string().min(1).max(4096),
  refresh_token_expires_in: z.number().int().positive(),
});
const storeValueSchema = z.object({ value: z.string().min(1).max(16_384) });

class AuthStoreUnavailableError extends Error {
  constructor() {
    super("The GitHub authorization session store is temporarily unavailable.");
    this.name = "AuthStoreUnavailableError";
  }
}

function isAuthStoreBinding(value: unknown): value is AuthStoreBinding {
  return (
    !!value &&
    typeof value === "object" &&
    "idFromName" in value &&
    typeof value.idFromName === "function" &&
    "get" in value &&
    typeof value.get === "function"
  );
}

function authStoreBinding(env: unknown): AuthStoreBinding | undefined {
  if (!env || typeof env !== "object") return undefined;
  const binding = (env as GithubEnvironment)["GITHUB_AUTH_STORE"];
  return isAuthStoreBinding(binding) ? binding : undefined;
}

function envString(env: GithubEnvironment, key: string): string | undefined {
  const value = env[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function readConfig(env: unknown): RuntimeConfig {
  if (!env || typeof env !== "object") return { availability: "unconfigured" };
  const values = env as GithubEnvironment;
  const clientId = envString(values, "GITHUB_APP_CLIENT_ID");
  const clientSecret = envString(values, "GITHUB_APP_CLIENT_SECRET");
  const redirect = envString(values, "GITHUB_APP_REDIRECT_URI");
  const sessionSecret = envString(values, "GITHUB_APP_SESSION_SECRET");
  const configuredValues = [clientId, clientSecret, redirect, sessionSecret];
  if (configuredValues.every((value) => value === undefined))
    return { availability: "unconfigured" };
  if (
    !clientId ||
    clientId.length > 128 ||
    !clientSecret ||
    clientSecret.length > 512 ||
    !redirect ||
    !sessionSecret ||
    sessionSecret.length < 43
  ) {
    return { availability: "invalid" };
  }

  let redirectUri: URL;
  try {
    redirectUri = new URL(redirect);
  } catch {
    return { availability: "invalid" };
  }
  const localHttp =
    redirectUri.protocol === "http:" && ["localhost", "127.0.0.1"].includes(redirectUri.hostname);
  if (
    (!localHttp && redirectUri.protocol !== "https:") ||
    redirectUri.pathname !== "/api/github/auth/callback" ||
    redirectUri.search ||
    redirectUri.hash ||
    redirectUri.username ||
    redirectUri.password
  ) {
    return { availability: "invalid" };
  }

  const store = authStoreBinding(env);
  if (!store) return { availability: "temporarily-unavailable" };
  return {
    availability: "configured",
    config: { clientId, clientSecret, redirectUri, sessionSecret },
    store,
  };
}

function runtimeConfig(request: Request, env: unknown): RuntimeConfig {
  const configured = readConfig(env);
  if (
    configured.availability === "configured" &&
    configured.config.redirectUri.origin !== new URL(request.url).origin
  ) {
    return { availability: "invalid" };
  }
  return configured;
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

async function open(value: string | undefined, secret: string): Promise<unknown> {
  if (!value) return undefined;
  try {
    const bytes = decodeB64url(value);
    if (bytes.length < 29 || bytes.length > 16_384) return undefined;
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes.slice(0, 12) },
      await encryptionKey(secret),
      bytes.slice(12),
    );
    return JSON.parse(new TextDecoder().decode(plaintext)) as unknown;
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
  const prefix = secureCookie(request) ? "__Host-devblocks_github_" : "devblocks_github_";
  return `${prefix}${kind}`;
}

function cookieHeader(
  request: Request,
  kind: "flow" | "session",
  value: string,
  maxAge: number,
): string {
  const secure = secureCookie(request);
  return `${cookieName(request, kind)}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

function jsonResponse(data: unknown, status = 200, headers?: HeadersInit): Response {
  const responseHeaders = new Headers(headers);
  responseHeaders.set("content-type", "application/json; charset=utf-8");
  responseHeaders.set("cache-control", "private, no-store");
  responseHeaders.set("x-content-type-options", "nosniff");
  return new Response(JSON.stringify(data), { status, headers: responseHeaders });
}

function redirectResponse(request: Request, destination: string, cookies: string[] = []): Response {
  const headers = new Headers({
    location: new URL(destination, request.url).toString(),
    "cache-control": "no-store",
    "referrer-policy": "no-referrer",
  });
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return new Response(null, { status: 302, headers });
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin || request.headers.get("sec-fetch-site") === "cross-site") return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

function randomId(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(32)));
}

async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return b64url(new Uint8Array(digest));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

async function storeRequest(
  binding: AuthStoreBinding,
  kind: "flow" | "session",
  id: string,
  path: string,
  init: RequestInit,
): Promise<Response> {
  if (!SESSION_ID_PATTERN.test(id)) throw new AuthStoreUnavailableError();
  try {
    const stub = binding.get(binding.idFromName(`${kind}:${id}`));
    return await stub.fetch(new Request(`https://github-auth-store${path}`, init));
  } catch {
    throw new AuthStoreUnavailableError();
  }
}

function storeJson(value: unknown): string {
  return JSON.stringify(value);
}

async function putStoredValue(
  binding: AuthStoreBinding,
  kind: "flow" | "session",
  id: string,
  value: string,
  expiresAt: number,
): Promise<void> {
  const response = await storeRequest(binding, kind, id, `/${kind}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: storeJson({ value, expiresAt }),
  });
  if (!response.ok) throw new AuthStoreUnavailableError();
}

async function getStoredValue(
  binding: AuthStoreBinding,
  kind: "flow" | "session",
  id: string,
): Promise<string | undefined> {
  const response = await storeRequest(binding, kind, id, `/${kind}`, { method: "GET" });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new AuthStoreUnavailableError();
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AuthStoreUnavailableError();
  }
  const parsed = storeValueSchema.safeParse(body);
  if (!parsed.success) throw new AuthStoreUnavailableError();
  return parsed.data.value;
}

async function consumeFlow(
  binding: AuthStoreBinding,
  id: string,
  expected: string,
): Promise<boolean> {
  const response = await storeRequest(binding, "flow", id, "/flow", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: storeJson({ expected }),
  });
  if (response.status === 404) return false;
  if (!response.ok) throw new AuthStoreUnavailableError();
  return true;
}

async function deleteSession(binding: AuthStoreBinding, id: string): Promise<void> {
  const response = await storeRequest(binding, "session", id, "/session", { method: "DELETE" });
  if (!response.ok) throw new AuthStoreUnavailableError();
}

async function setRefreshLock(
  binding: AuthStoreBinding,
  id: string,
  owner: string,
): Promise<boolean> {
  const response = await storeRequest(binding, "session", id, "/session/lock", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: storeJson({ owner, expiresAt: Date.now() + REFRESH_LOCK_SECONDS * 1000 }),
  });
  if (!response.ok) throw new AuthStoreUnavailableError();
  const body: unknown = await response.json();
  return isRecord(body) && body["acquired"] === true;
}

async function releaseRefreshLock(
  binding: AuthStoreBinding,
  id: string,
  owner: string,
): Promise<void> {
  const response = await storeRequest(binding, "session", id, "/session/lock", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: storeJson({ owner }),
  });
  if (!response.ok) throw new AuthStoreUnavailableError();
}

function sessionExpiresAt(session: GithubSession): number {
  return Math.min(session.createdAt + SESSION_COOKIE_MAX_SECONDS * 1000, session.refreshExpiresAt);
}

function sessionCookieMaxAge(session: GithubSession): number {
  return Math.max(0, Math.floor((sessionExpiresAt(session) - Date.now()) / 1000));
}

async function readSession(
  request: Request,
  config: AppConfig,
  store: AuthStoreBinding,
): Promise<{ id: string; session: GithubSession } | undefined> {
  const id = cookieValue(request, cookieName(request, "session"));
  if (!id || !SESSION_ID_PATTERN.test(id)) return undefined;
  const encrypted = await getStoredValue(store, "session", id);
  const parsed = githubSessionSchema.safeParse(await open(encrypted, config.sessionSecret));
  if (
    !parsed.success ||
    parsed.data.createdAt > Date.now() ||
    Date.now() >= sessionExpiresAt(parsed.data) ||
    parsed.data.refreshExpiresAt <= Date.now()
  ) {
    await deleteSession(store, id);
    return undefined;
  }
  return { id, session: parsed.data };
}

function parseTokenResponse(value: unknown): TokenResponse | undefined {
  const parsed = tokenResponseSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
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
      signal: AbortSignal.timeout(10_000),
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
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return undefined;
    const body: unknown = await response.json();
    if (!isRecord(body)) return undefined;
    const login = body["login"];
    return typeof login === "string" &&
      /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(login)
      ? login
      : undefined;
  } catch {
    return undefined;
  }
}

type RefreshResult =
  | { status: "refreshed"; session: GithubSession }
  | { status: "expired" }
  | { status: "unavailable" };

async function requestRefresh(
  fetcher: typeof fetch,
  config: AppConfig,
  session: GithubSession,
): Promise<{ kind: "ok"; value: TokenResponse } | { kind: "invalid" } | { kind: "unavailable" }> {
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
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 400 || response.status === 401 || response.status === 422) {
      return { kind: "invalid" };
    }
    if (!response.ok) return { kind: "unavailable" };
    const value = parseTokenResponse(await response.json());
    return value ? { kind: "ok", value } : { kind: "invalid" };
  } catch {
    return { kind: "unavailable" };
  }
}

async function decodeSession(
  store: AuthStoreBinding,
  config: AppConfig,
  id: string,
): Promise<GithubSession | undefined> {
  const encrypted = await getStoredValue(store, "session", id);
  const parsed = githubSessionSchema.safeParse(await open(encrypted, config.sessionSecret));
  return parsed.success ? parsed.data : undefined;
}

async function refreshSessionIfNeeded(
  store: AuthStoreBinding,
  config: AppConfig,
  id: string,
  session: GithubSession,
  fetcher: typeof fetch,
): Promise<RefreshResult> {
  if (session.accessExpiresAt > Date.now() + 60_000) {
    return { status: "refreshed", session };
  }

  const waits = [100, 200, 400, 800, 1_600];
  for (const wait of waits) {
    const owner = randomId();
    if (await setRefreshLock(store, id, owner)) {
      try {
        const latest = await decodeSession(store, config, id);
        if (!latest || Date.now() >= sessionExpiresAt(latest)) return { status: "expired" };
        if (latest.accessExpiresAt > Date.now() + 60_000) {
          return { status: "refreshed", session: latest };
        }
        const token = await requestRefresh(fetcher, config, latest);
        if (token.kind === "invalid") {
          await deleteSession(store, id);
          return { status: "expired" };
        }
        if (token.kind === "unavailable") return { status: "unavailable" };
        const now = Date.now();
        const next: GithubSession = {
          login: latest.login,
          accessToken: token.value.access_token,
          accessExpiresAt: now + token.value.expires_in * 1000,
          refreshToken: token.value.refresh_token,
          refreshExpiresAt: now + token.value.refresh_token_expires_in * 1000,
          createdAt: latest.createdAt,
        };
        const expiresAt = sessionExpiresAt(next);
        if (expiresAt <= now) {
          await deleteSession(store, id);
          return { status: "expired" };
        }
        await putStoredValue(
          store,
          "session",
          id,
          await seal(next, config.sessionSecret),
          expiresAt,
        );
        return { status: "refreshed", session: next };
      } finally {
        await releaseRefreshLock(store, id, owner);
      }
    }

    await new Promise((resolve) => setTimeout(resolve, wait));
    const latest = await decodeSession(store, config, id);
    if (!latest || Date.now() >= sessionExpiresAt(latest)) return { status: "expired" };
    if (latest.accessExpiresAt > Date.now() + 60_000) {
      return { status: "refreshed", session: latest };
    }
  }
  return { status: "unavailable" };
}

async function revokeGrant(
  fetcher: typeof fetch,
  config: AppConfig,
  accessToken: string,
): Promise<boolean> {
  try {
    const response = await fetcher(
      `https://api.github.com/applications/${encodeURIComponent(config.clientId)}/grant`,
      {
        method: "DELETE",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Basic ${btoa(`${config.clientId}:${config.clientSecret}`)}`,
          "Content-Type": "application/json",
          "X-GitHub-Api-Version": GITHUB_API_VERSION,
        },
        body: JSON.stringify({ access_token: accessToken }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    return response.status === 204;
  } catch {
    return false;
  }
}

function unavailableRedirect(request: Request, cookies: string[] = []): Response {
  return redirectResponse(request, "/profile?github-contributions=unavailable", cookies);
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

  const isGet = request.method === "GET";
  const isPost = request.method === "POST";
  if (
    (path === "/api/github/auth/status" && !isGet) ||
    (path === "/api/github/auth/start" && !isGet) ||
    (path === "/api/github/auth/callback" && !isGet) ||
    (path === "/api/github/contributions" && !isGet) ||
    (path === "/api/github/auth/disconnect" && !isPost)
  ) {
    return jsonResponse({ error: "Method not allowed." }, 405, {
      allow: path.endsWith("disconnect") ? "POST" : "GET",
    });
  }

  if (path === "/api/github/auth/status") {
    const configured = runtimeConfig(request, env);
    if (configured.availability !== "configured") {
      return jsonResponse({
        availability: configured.availability,
        enabled: false,
        connected: false,
      });
    }
    try {
      const session = await readSession(request, configured.config, configured.store);
      return jsonResponse({
        availability: "configured" satisfies Availability,
        enabled: true,
        connected: !!session,
        ...(session ? { username: session.session.login } : {}),
      });
    } catch (error) {
      if (error instanceof AuthStoreUnavailableError) {
        return jsonResponse({
          availability: "temporarily-unavailable" satisfies Availability,
          enabled: false,
          connected: false,
        });
      }
      throw error;
    }
  }

  if (path === "/api/github/auth/start") {
    const configured = runtimeConfig(request, env);
    if (configured.availability !== "configured") {
      return jsonResponse(
        {
          error: "GitHub contribution authorization is not available on this server.",
          availability: configured.availability,
        },
        503,
      );
    }
    try {
      const previousSessionId = cookieValue(request, cookieName(request, "session"));
      const state = randomId();
      const verifier = randomId();
      const flow: FlowState = {
        state,
        verifier,
        createdAt: Date.now(),
        ...(previousSessionId && SESSION_ID_PATTERN.test(previousSessionId)
          ? { previousSessionId }
          : {}),
      };
      const flowId = randomId();
      await putStoredValue(
        configured.store,
        "flow",
        flowId,
        await seal(flow, configured.config.sessionSecret),
        Date.now() + FLOW_COOKIE_TTL_SECONDS * 1000,
      );
      const authorize = new URL("https://github.com/login/oauth/authorize");
      authorize.searchParams.set("client_id", configured.config.clientId);
      authorize.searchParams.set("redirect_uri", configured.config.redirectUri.toString());
      authorize.searchParams.set("state", state);
      authorize.searchParams.set("code_challenge", await pkceChallenge(verifier));
      authorize.searchParams.set("code_challenge_method", "S256");
      authorize.searchParams.set("scope", "offline_access");
      return redirectResponse(request, authorize.toString(), [
        cookieHeader(request, "flow", flowId, FLOW_COOKIE_TTL_SECONDS),
      ]);
    } catch (error) {
      if (error instanceof AuthStoreUnavailableError) {
        return jsonResponse(
          { error: "The GitHub authorization session store is temporarily unavailable." },
          503,
        );
      }
      throw error;
    }
  }

  if (path === "/api/github/auth/callback") {
    const clearFlow = cookieHeader(request, "flow", "", 0);
    const configured = runtimeConfig(request, env);
    if (configured.availability !== "configured") return unavailableRedirect(request, [clearFlow]);
    try {
      const flowId = cookieValue(request, cookieName(request, "flow"));
      const encrypted =
        flowId && SESSION_ID_PATTERN.test(flowId)
          ? await getStoredValue(configured.store, "flow", flowId)
          : undefined;
      const flow = flowStateSchema.safeParse(
        await open(encrypted, configured.config.sessionSecret),
      );
      const state = url.searchParams.get("state");
      if (
        !flow.success ||
        !flowId ||
        Date.now() - flow.data.createdAt > FLOW_COOKIE_TTL_SECONDS * 1000 ||
        flow.data.createdAt > Date.now() ||
        !state ||
        state !== flow.data.state
      ) {
        return redirectResponse(request, "/profile?github-contributions=failed", [clearFlow]);
      }
      if (!(await consumeFlow(configured.store, flowId, encrypted!))) {
        return redirectResponse(request, "/profile?github-contributions=failed", [clearFlow]);
      }
      const code = url.searchParams.get("code");
      if (
        !code ||
        code.length > 2048 ||
        !/^[A-Za-z0-9._-]+$/.test(code) ||
        url.searchParams.has("error")
      ) {
        return redirectResponse(request, "/profile?github-contributions=failed", [clearFlow]);
      }
      const token = await exchangeCode(fetcher, configured.config, code, flow.data.verifier);
      const login = token ? await fetchLogin(fetcher, token.access_token) : undefined;
      if (!token || !login)
        return redirectResponse(request, "/profile?github-contributions=failed", [clearFlow]);

      const now = Date.now();
      const session: GithubSession = {
        login,
        accessToken: token.access_token,
        accessExpiresAt: now + token.expires_in * 1000,
        refreshToken: token.refresh_token,
        refreshExpiresAt: now + token.refresh_token_expires_in * 1000,
        createdAt: now,
      };
      const sessionId = randomId();
      const expiresAt = sessionExpiresAt(session);
      if (expiresAt <= now)
        return redirectResponse(request, "/profile?github-contributions=failed", [clearFlow]);
      await putStoredValue(
        configured.store,
        "session",
        sessionId,
        await seal(session, configured.config.sessionSecret),
        expiresAt,
      );
      if (flow.data.previousSessionId) {
        await deleteSession(configured.store, flow.data.previousSessionId);
      }
      return redirectResponse(request, "/profile?github-contributions=connected", [
        clearFlow,
        cookieHeader(request, "session", sessionId, sessionCookieMaxAge(session)),
      ]);
    } catch (error) {
      if (error instanceof AuthStoreUnavailableError)
        return unavailableRedirect(request, [clearFlow]);
      throw error;
    }
  }

  if (path === "/api/github/auth/disconnect") {
    if (!sameOrigin(request)) return jsonResponse({ error: "Cross-origin request rejected." }, 403);
    const sessionId = cookieValue(request, cookieName(request, "session"));
    const clearSession = cookieHeader(request, "session", "", 0);
    let session: GithubSession | undefined;
    const configResult = readConfig(env);
    const store = authStoreBinding(env);
    const revokeConfig =
      configResult.availability === "configured" ? configResult.config : undefined;
    try {
      if (sessionId && SESSION_ID_PATTERN.test(sessionId)) {
        if (!store) {
          return jsonResponse(
            { error: "The session store is temporarily unavailable.", disconnected: false },
            503,
            { "set-cookie": clearSession },
          );
        }
        if (revokeConfig) session = await decodeSession(store, revokeConfig, sessionId);
        await deleteSession(store, sessionId);
      }
    } catch (error) {
      if (error instanceof AuthStoreUnavailableError) {
        return jsonResponse(
          { error: "The session could not be invalidated; try again.", disconnected: false },
          503,
          { "set-cookie": clearSession },
        );
      }
      throw error;
    }
    const revoked =
      session && revokeConfig
        ? await revokeGrant(fetcher, revokeConfig, session.accessToken)
        : false;
    return jsonResponse(
      {
        disconnected: true,
        revoked,
        ...(session && !revoked
          ? {
              message:
                "Local access was removed; revoke the GitHub App grant in GitHub settings if needed.",
            }
          : {}),
      },
      200,
      { "set-cookie": clearSession },
    );
  }

  const configured = runtimeConfig(request, env);
  if (configured.availability !== "configured") {
    return jsonResponse(
      {
        error: "GitHub contribution authorization is not available on this server.",
        availability: configured.availability,
      },
      503,
    );
  }
  try {
    const current = await readSession(request, configured.config, configured.store);
    if (!current) return jsonResponse({ error: "Connect GitHub to load contribution data." }, 401);
    const refreshed = await refreshSessionIfNeeded(
      configured.store,
      configured.config,
      current.id,
      current.session,
      fetcher,
    );
    if (refreshed.status === "expired") {
      await deleteSession(configured.store, current.id);
      return jsonResponse({ error: "GitHub authorization expired. Reconnect to continue." }, 401, {
        "set-cookie": cookieHeader(request, "session", "", 0),
      });
    }
    if (refreshed.status === "unavailable") {
      return jsonResponse(
        { error: "GitHub authorization is temporarily unavailable. Try again shortly." },
        503,
        { "retry-after": "5" },
      );
    }
    const session = refreshed.session;
    const provider = createGithubGraphqlContributionProvider({
      token: session.accessToken,
      fetch: fetcher,
      ...contributionCacheOptions,
    });
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    if ((from && !CONTRIBUTION_DATE.test(from)) || (to && !CONTRIBUTION_DATE.test(to))) {
      return jsonResponse({ error: "Contribution dates must use YYYY-MM-DD." }, 400);
    }
    const result = await provider.getContributionCalendar(session.login, {
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    });
    const headers = new Headers();
    if (refreshed.session.accessExpiresAt !== current.session.accessExpiresAt) {
      headers.append(
        "set-cookie",
        cookieHeader(request, "session", current.id, sessionCookieMaxAge(session)),
      );
    }
    return jsonResponse({ calendar: result.calendar, rateLimit: result.rateLimit }, 200, headers);
  } catch (error) {
    if (error instanceof AuthStoreUnavailableError) {
      return jsonResponse(
        { error: "The GitHub authorization session store is temporarily unavailable." },
        503,
      );
    }
    if (error instanceof GithubContributionError) {
      const status =
        error.status === 401
          ? 401
          : error.status === 403 || error.status === 429
            ? error.status
            : 502;
      return jsonResponse({ error: error.message, rateLimit: error.rateLimit }, status);
    }
    throw error;
  }
}

export type GithubAuthorizationAvailability = Availability;
