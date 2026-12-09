// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  RegistryClient,
  SAMPLE_PRESETS,
  SAMPLE_REGISTRY_INDEX,
  resolveManifestUrl,
  serializeManifestCanonical,
  validateManifestJson,
  validateManifestObject,
  validateRegistryUrl,
} from "../src/index.ts";

const basePreset = () => structuredClone(SAMPLE_PRESETS[0]!);

describe("community registry security", () => {
  it("rejects arbitrary executable JS fields and unknown keys", () => {
    for (const key of [
      "script",
      "eval",
      "function",
      "code",
      "render",
      "postinstall",
      "jsx",
      "unknownExtra",
    ]) {
      const m = { ...basePreset(), [key]: "console.log(1)" };
      const res = validateManifestObject(m);
      expect(res.valid, key).toBe(false);
    }
  });

  it("rejects prototype pollution keys in raw JSON", () => {
    const raw = `{"__proto__": {"polluted": true}, "id": "community.x"}`;
    const res = validateManifestJson(raw);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === "PROTOTYPE_POLLUTION")).toBe(true);
  });

  it("rejects JSX, script elements, raw SVG, raw HTML, and event handlers", () => {
    const payloads = [
      "<script>alert(1)</script>",
      "<svg onload=alert(1)></svg>",
      "<iframe src='https://evil.example'></iframe>",
      "<img src=x onerror=alert(1)>",
      "{() => fetch('https://evil.example')}",
      "javascript:alert(document.cookie)",
      "data:text/html,<script>alert(1)</script>",
      "eval('process.exit(1)')",
    ];
    for (const payload of payloads) {
      const m = basePreset();
      m.props = { tagline: payload };
      const res = validateManifestObject(m);
      expect(res.valid, payload).toBe(false);
      expect(res.issues.some((i) => i.code === "UNSAFE_PAYLOAD")).toBe(true);
    }
  });

  it("rejects untrusted dependencies and unknown renderer references", () => {
    const badDep = { ...basePreset(), dependencies: ["evil-npm-pkg"] };
    expect(validateManifestObject(badDep).valid).toBe(false);

    const badRenderer = { ...basePreset(), renderer: "evil-renderer" };
    expect(validateManifestObject(badRenderer).valid).toBe(false);
  });

  it("rejects invalid, non-HTTPS, localhost, loopback, and private-network registry URLs", () => {
    const blocked = [
      "http://example.org/registry.json",
      "https://localhost/registry.json",
      "https://sub.localhost/registry.json",
      "https://127.0.0.1/registry.json",
      "https://[::1]/registry.json",
      "https://10.0.0.1/registry.json",
      "https://172.16.5.1/registry.json",
      "https://192.168.1.50/registry.json",
      "https://169.254.169.254/latest/meta-data",
      "https://my-host.local/registry.json",
      "https://user:pass@example.org/registry.json",
      "https://example.org:8443/registry.json",
      "https://example.org/registry.json?token=abc",
      "file:///etc/passwd",
    ];
    for (const url of blocked) {
      expect(validateRegistryUrl(url).ok, url).toBe(false);
    }
    expect(validateRegistryUrl("https://registry.example.org/registry.json").ok).toBe(true);
  });

  it("prevents cross-origin and traversal manifestPath resolution", () => {
    expect(
      resolveManifestUrl("https://registry.example.org/v1/registry.json", "../secret.json").ok,
    ).toBe(false);
    expect(
      resolveManifestUrl("https://registry.example.org/v1/registry.json", "/abs.json").ok,
    ).toBe(false);
    expect(
      resolveManifestUrl("https://registry.example.org/v1/registry.json", "https://evil.org/m.json")
        .ok,
    ).toBe(false);
    const ok = resolveManifestUrl(
      "https://registry.example.org/v1/registry.json",
      "components/neon/manifest.json",
    );
    expect(ok).toEqual({
      ok: true,
      url: "https://registry.example.org/v1/components/neon/manifest.json",
    });
  });

  it("blocks HTTP redirects, oversized responses, malformed hashes, and never sends credentials", async () => {
    const redirectFetch = vi.fn(async () => ({
      ok: false,
      status: 302,
      redirected: true,
      headers: new Headers(),
      text: async () => "{}",
    })) as unknown as typeof fetch;

    const clientRedirect = new RegistryClient({ fetcher: redirectFetch });
    const rRedir = await clientRedirect.fetchIndex("https://registry.example.org/registry.json");
    expect(rRedir.ok).toBe(false);
    if (!rRedir.ok) expect(rRedir.code).toBe("REDIRECT_BLOCKED");

    const bigFetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      // Ensure no Authorization or Cookie header and credentials omit
      expect(init?.credentials).toBe("omit");
      expect(init?.redirect).toBe("error");
      expect(new Headers(init?.headers).has("Authorization")).toBe(false);
      return new Response("x".repeat(600_000), { status: 200 });
    }) as unknown as typeof fetch;

    const clientBig = new RegistryClient({ fetcher: bigFetch });
    const rBig = await clientBig.fetchIndex("https://registry.example.org/registry.json");
    expect(rBig.ok).toBe(false);
    if (!rBig.ok) expect(rBig.code).toBe("RESPONSE_TOO_LARGE");
  });

  it("detects SHA-256 tampering between index and fetched manifest", async () => {
    const manifestText = serializeManifestCanonical(SAMPLE_PRESETS[0]!);
    const tamperedText = manifestText.replace("Neon Profile Hero", "Tampered Hero");
    const indexText = JSON.stringify(SAMPLE_REGISTRY_INDEX);

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const u = String(input);
      if (u.endsWith("registry.json")) return new Response(indexText, { status: 200 });
      return new Response(tamperedText, { status: 200 });
    }) as unknown as typeof fetch;

    const client = new RegistryClient({ fetcher: fetchMock });
    const idx = await client.fetchIndex("https://registry.example.org/registry.json");
    expect(idx.ok).toBe(true);
    if (idx.ok) {
      const entry = idx.data.artifacts[0]!;
      const mRes = await client.fetchManifest("https://registry.example.org/registry.json", entry);
      expect(mRes.ok).toBe(false);
      if (!mRes.ok) expect(mRes.code).toBe("HASH_MISMATCH");
    }
  });

  it("deduplicates concurrent requests and falls back to stale cache on network failure", async () => {
    let calls = 0;
    let shouldFail = false;
    const indexText = JSON.stringify(SAMPLE_REGISTRY_INDEX);
    const fetchMock = vi.fn(async () => {
      calls++;
      if (shouldFail) throw new Error("network down");
      return new Response(indexText, { status: 200 });
    }) as unknown as typeof fetch;

    const client = new RegistryClient({ fetcher: fetchMock, cacheTtlMs: 100 });
    const [a, b] = await Promise.all([
      client.fetchIndex("https://registry.example.org/registry.json", { now: 1000 }),
      client.fetchIndex("https://registry.example.org/registry.json", { now: 1000 }),
    ]);
    expect(calls).toBe(1);
    expect(a.ok && b.ok).toBe(true);

    shouldFail = true;
    const res = await client.fetchIndex("https://registry.example.org/registry.json", {
      refresh: true,
      allowStaleOnError: true,
      now: 5000,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.stale).toBe(true);
      expect(res.fromCache).toBe(true);
    }
  });

  it("rejects malformed hashes, unsafe asset URLs in props, and security-override attempts", () => {
    const malformedHashRes = validateManifestJson(serializeManifestCanonical(SAMPLE_PRESETS[0]!), {
      expectedSha256: "not-a-valid-sha256",
    });
    expect(malformedHashRes.valid).toBe(false);
    expect(malformedHashRes.issues.some((i) => i.code === "MALFORMED_HASH")).toBe(true);

    const httpAsset = basePreset();
    httpAsset.props = { avatarUrl: "http://127.0.0.1/avatar.png" };
    const httpRes = validateManifestObject(httpAsset);
    expect(httpRes.valid).toBe(false);
    expect(httpRes.issues.some((i) => i.code === "UNSAFE_ASSET_URL")).toBe(true);

    const overrideAttempt = basePreset();
    overrideAttempt.props = { renderer: "custom-untrusted", allowScripts: true };
    const ovRes = validateManifestObject(overrideAttempt);
    expect(ovRes.valid).toBe(false);
    expect(ovRes.issues.some((i) => i.code === "UNKNOWN_PROPERTY")).toBe(true);

    const urlDep = { ...basePreset(), dependencies: ["https://cdn.example.org/evil.js"] };
    expect(validateManifestObject(urlDep).valid).toBe(false);
  });
});
