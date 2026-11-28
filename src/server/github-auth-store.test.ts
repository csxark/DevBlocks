import { describe, expect, it, vi } from "vitest";
import { GithubAuthStore } from "./github-auth-store";

type Value = { value: string; expiresAt: number };
type Lock = { owner: string; expiresAt: number };

class MemoryStorage {
  private readonly values = new Map<string, unknown>();
  private transactionQueue: Promise<void> = Promise.resolve();
  alarmAt: number | undefined;

  async get<T>(key: string): Promise<T | undefined> {
    return this.values.get(key) as T | undefined;
  }

  async put<T>(key: string, value: T): Promise<void> {
    this.values.set(key, value);
  }

  async delete(key: string): Promise<boolean> {
    return this.values.delete(key);
  }

  transaction<T>(callback: (transaction: this) => Promise<T>): Promise<T> {
    const result = this.transactionQueue.then(() => callback(this));
    this.transactionQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  async setAlarm(timestamp: number): Promise<void> {
    this.alarmAt = timestamp;
  }

  async deleteAlarm(): Promise<void> {
    this.alarmAt = undefined;
  }
}

function makeStore() {
  const storage = new MemoryStorage();
  const store = new GithubAuthStore({ storage });
  return { storage, store };
}

function storeRequest(path: string, method: string, body?: unknown): Request {
  return new Request(`https://auth-store.test${path}`, {
    method,
    ...(body === undefined
      ? {}
      : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  });
}

describe("GithubAuthStore", () => {
  it("consumes a flow exactly once under concurrent callbacks", async () => {
    const { storage, store } = makeStore();
    const value = "encrypted-flow-value";
    await store.fetch(storeRequest("/flow", "PUT", { value, expiresAt: Date.now() + 60_000 }));

    const consume = () => store.fetch(storeRequest("/flow", "POST", { expected: value }));
    const results = await Promise.all([consume(), consume()]);

    expect(results.map((response) => response.status).sort()).toEqual([200, 404]);
    expect(storage.alarmAt).toBeUndefined();
    expect((await store.fetch(storeRequest("/flow", "GET"))).status).toBe(404);
  });

  it("expires stored flows and clears their alarm", async () => {
    vi.useFakeTimers();
    try {
      const { storage, store } = makeStore();
      const expiresAt = Date.now() + 1_000;
      await store.fetch(storeRequest("/flow", "PUT", { value: "flow", expiresAt }));
      expect(storage.alarmAt).toBe(expiresAt);

      vi.setSystemTime(expiresAt + 1);
      expect((await store.fetch(storeRequest("/flow", "GET"))).status).toBe(404);
      expect(storage.alarmAt).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("expires sessions and clears the session lock", async () => {
    vi.useFakeTimers();
    try {
      const { storage, store } = makeStore();
      const owner = "A".repeat(43);
      const expiresAt = Date.now() + 1_000;
      await store.fetch(storeRequest("/session", "PUT", { value: "session", expiresAt }));
      await store.fetch(
        storeRequest("/session/lock", "POST", { owner, expiresAt: Date.now() + 500 }),
      );

      vi.setSystemTime(expiresAt + 1);
      expect((await store.fetch(storeRequest("/session", "GET"))).status).toBe(404);
      expect(await storage.get<Value>("value")).toBeUndefined();
      expect(await storage.get<Lock>("refresh-lock")).toBeUndefined();
      expect(storage.alarmAt).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("grants one refresh lock at a time and only releases it for its owner", async () => {
    const { store } = makeStore();
    const sessionExpiry = Date.now() + 60_000;
    await store.fetch(
      storeRequest("/session", "PUT", { value: "session", expiresAt: sessionExpiry }),
    );
    const firstOwner = "A".repeat(43);
    const secondOwner = "B".repeat(43);
    const lockExpiry = Date.now() + 10_000;
    const acquire = (owner: string) =>
      store.fetch(storeRequest("/session/lock", "POST", { owner, expiresAt: lockExpiry }));

    const results = await Promise.all([acquire(firstOwner), acquire(secondOwner)]);
    const acquired = await Promise.all(results.map((response) => response.json()));
    expect(acquired.map((result) => (result as { acquired: boolean }).acquired).sort()).toEqual([
      false,
      true,
    ]);

    const ownerToRelease = (acquired[0] as { acquired: boolean }).acquired
      ? firstOwner
      : secondOwner;
    const otherOwner = ownerToRelease === firstOwner ? secondOwner : firstOwner;
    const rejectedRelease = await store.fetch(
      storeRequest("/session/lock", "DELETE", { owner: otherOwner }),
    );
    expect(await rejectedRelease.json()).toEqual({ released: false });

    const successfulRelease = await store.fetch(
      storeRequest("/session/lock", "DELETE", { owner: ownerToRelease }),
    );
    expect(await successfulRelease.json()).toEqual({ released: true });
    expect((await acquire(otherOwner).then((response) => response.json())).acquired).toBe(true);
  });
});
