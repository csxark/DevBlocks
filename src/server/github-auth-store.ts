type StoreTransaction = {
  get<T>(key: string): Promise<T | undefined>;
  put<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<boolean>;
};

type StoreStorage = StoreTransaction & {
  transaction<T>(callback: (transaction: StoreTransaction) => Promise<T>): Promise<T>;
  setAlarm(timestamp: number): Promise<void>;
  deleteAlarm(): Promise<void>;
};

type StoreState = { storage: StoreStorage };

type StoredValue = { value: string; expiresAt: number };
type RefreshLock = { owner: string; expiresAt: number };

const VALUE_KEY = "value";
const LOCK_KEY = "refresh-lock";
const FLOW_ID_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const MAX_STORED_VALUE_LENGTH = 16_384;
const MAX_TTL_MS = 31 * 24 * 60 * 60 * 1000;

function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "private, no-store",
    },
  });
}

async function readJson(request: Request): Promise<Record<string, unknown> | undefined> {
  try {
    const body: unknown = await request.json();
    return body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

export class GithubAuthStore {
  constructor(private readonly state: StoreState) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length === 1 && parts[0] === "flow") return this.handleFlow(request);
    if (
      (parts.length === 1 && parts[0] === "session") ||
      (parts.length === 2 && parts[0] === "session" && parts[1] === "lock")
    ) {
      return this.handleSession(request);
    }
    return jsonResponse({ error: "Not found." }, 404);
  }

  async alarm(): Promise<void> {
    await this.state.storage.delete(VALUE_KEY);
    await this.state.storage.delete(LOCK_KEY);
    await this.state.storage.deleteAlarm();
  }

  private async handleFlow(request: Request): Promise<Response> {
    if (request.method === "PUT") {
      const body = await readJson(request);
      const value = body && this.parseStoredValue(body);
      if (!value) return jsonResponse({ error: "Invalid flow." }, 400);
      await this.state.storage.put(VALUE_KEY, value);
      await this.state.storage.setAlarm(value.expiresAt);
      return new Response(null, { status: 204 });
    }

    if (request.method === "GET") {
      const stored = await this.state.storage.get<StoredValue>(VALUE_KEY);
      if (!this.isStoredValue(stored)) return jsonResponse({ error: "Flow not found." }, 404);
      if (stored.expiresAt <= Date.now()) {
        await this.alarm();
        return jsonResponse({ error: "Flow expired." }, 404);
      }
      return jsonResponse({ value: stored.value });
    }

    if (request.method === "POST") {
      const body = await readJson(request);
      if (typeof body?.["expected"] !== "string") {
        return jsonResponse({ error: "Invalid flow." }, 400);
      }
      const consumed = await this.state.storage.transaction(async (transaction) => {
        const stored = await transaction.get<StoredValue>(VALUE_KEY);
        if (!this.isStoredValue(stored)) return undefined;
        if (stored.expiresAt <= Date.now() || stored.value !== body["expected"]) {
          if (stored.expiresAt <= Date.now()) await transaction.delete(VALUE_KEY);
          return undefined;
        }
        await transaction.delete(VALUE_KEY);
        return stored.value;
      });
      if (!consumed) return jsonResponse({ error: "Flow was already used or expired." }, 404);
      await this.state.storage.deleteAlarm();
      return jsonResponse({ value: consumed });
    }

    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  private async handleSession(request: Request): Promise<Response> {
    const isLockRequest = new URL(request.url).pathname === "/session/lock";
    if (isLockRequest) return this.handleSessionLock(request);

    if (request.method === "PUT") {
      const body = await readJson(request);
      const value = body && this.parseStoredValue(body);
      if (!value) return jsonResponse({ error: "Invalid session." }, 400);
      await this.state.storage.put(VALUE_KEY, value);
      await this.state.storage.setAlarm(value.expiresAt);
      return new Response(null, { status: 204 });
    }

    if (request.method === "GET") {
      const stored = await this.state.storage.get<StoredValue>(VALUE_KEY);
      if (!this.isStoredValue(stored)) return jsonResponse({ error: "Session not found." }, 404);
      if (stored.expiresAt <= Date.now()) {
        await this.alarm();
        return jsonResponse({ error: "Session expired." }, 404);
      }
      return jsonResponse({ value: stored.value, expiresAt: stored.expiresAt });
    }

    if (request.method === "DELETE") {
      await this.alarm();
      return new Response(null, { status: 204 });
    }

    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  private async handleSessionLock(request: Request): Promise<Response> {
    if (request.method === "POST") {
      const body = await readJson(request);
      const owner = body?.["owner"];
      const expiresAt = body?.["expiresAt"];
      if (
        typeof owner !== "string" ||
        !FLOW_ID_PATTERN.test(owner) ||
        typeof expiresAt !== "number" ||
        !Number.isSafeInteger(expiresAt) ||
        expiresAt <= Date.now() ||
        expiresAt > Date.now() + 60_000
      ) {
        return jsonResponse({ error: "Invalid refresh lock." }, 400);
      }
      const acquired = await this.state.storage.transaction(async (transaction) => {
        const stored = await transaction.get<StoredValue>(VALUE_KEY);
        if (!this.isStoredValue(stored) || stored.expiresAt <= Date.now()) return false;
        const current = await transaction.get<RefreshLock>(LOCK_KEY);
        if (current && current.expiresAt > Date.now()) return false;
        await transaction.put(LOCK_KEY, { owner, expiresAt } satisfies RefreshLock);
        return true;
      });
      return jsonResponse({ acquired });
    }

    if (request.method === "DELETE") {
      const body = await readJson(request);
      const owner = body?.["owner"];
      if (typeof owner !== "string" || !FLOW_ID_PATTERN.test(owner)) {
        return jsonResponse({ error: "Invalid refresh lock." }, 400);
      }
      const released = await this.state.storage.transaction(async (transaction) => {
        const current = await transaction.get<RefreshLock>(LOCK_KEY);
        if (!current || current.owner !== owner) return false;
        await transaction.delete(LOCK_KEY);
        return true;
      });
      return jsonResponse({ released });
    }

    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  private parseStoredValue(value: Record<string, unknown>): StoredValue | undefined {
    const stored = value["value"];
    const expiresAt = value["expiresAt"];
    if (
      typeof stored !== "string" ||
      stored.length === 0 ||
      stored.length > MAX_STORED_VALUE_LENGTH ||
      typeof expiresAt !== "number" ||
      !Number.isSafeInteger(expiresAt) ||
      expiresAt <= Date.now() ||
      expiresAt > Date.now() + MAX_TTL_MS
    ) {
      return undefined;
    }
    return { value: stored, expiresAt };
  }

  private isStoredValue(value: StoredValue | undefined): value is StoredValue {
    return (
      !!value &&
      typeof value.value === "string" &&
      value.value.length > 0 &&
      value.value.length <= MAX_STORED_VALUE_LENGTH &&
      Number.isSafeInteger(value.expiresAt)
    );
  }
}
