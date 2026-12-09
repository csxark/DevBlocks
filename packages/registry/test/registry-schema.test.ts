// @vitest-environment node
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_COMPATIBILITY_ENV,
  SAMPLE_COMMUNITY_MANIFESTS,
  SAMPLE_COMPOSITIONS,
  SAMPLE_PRESETS,
  SAMPLE_REGISTRY_INDEX,
  evaluateCompatibility,
  filterDiscoveredArtifacts,
  indexToDiscoveredArtifacts,
  manifestPathForSample,
  resolveArtifactStatus,
  serializeManifestCanonical,
  sha256Hex,
  validateManifestJson,
  validateManifestObject,
  validateRegistryBundle,
  validateRegistryIndex,
} from "../src/index.ts";

const basePreset = () => structuredClone(SAMPLE_PRESETS[0]!);
const baseIndex = () => structuredClone(SAMPLE_REGISTRY_INDEX);

describe("registry schema & compatibility", () => {
  it("computes FIPS 180-4 SHA-256 identical to node:crypto", () => {
    for (const input of [
      "",
      "hello world",
      serializeManifestCanonical(SAMPLE_PRESETS[0]!),
      "unicode-тест-🚀",
    ]) {
      const expected = createHash("sha256").update(input, "utf8").digest("hex");
      expect(sha256Hex(input)).toBe(expected);
    }
  });

  it("validates all bundled sample presets, compositions, and registry bundle", () => {
    expect(SAMPLE_PRESETS.length).toBeGreaterThanOrEqual(3);
    expect(SAMPLE_COMPOSITIONS.length).toBeGreaterThanOrEqual(2);

    const idxRes = validateRegistryIndex(SAMPLE_REGISTRY_INDEX);
    expect(idxRes.valid).toBe(true);

    const map: Record<string, string> = {};
    for (const m of SAMPLE_COMMUNITY_MANIFESTS) {
      const raw = serializeManifestCanonical(m);
      const res = validateManifestJson(raw);
      expect(res.valid, m.id).toBe(true);
      map[manifestPathForSample(m)] = raw;
    }

    const bundleIssues = validateRegistryBundle(SAMPLE_REGISTRY_INDEX, map);
    expect(bundleIssues.filter((i) => i.severity === "error")).toEqual([]);
  });

  it("rejects invalid JSON", () => {
    const res = validateManifestJson("{not-valid-json");
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === "INVALID_JSON")).toBe(true);
  });

  it("rejects unknown renderer", () => {
    const m = { ...basePreset(), renderer: "custom-third-party-widget" };
    const res = validateManifestObject(m);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === "UNTRUSTED_RENDERER")).toBe(true);
  });

  it("rejects unknown or type-mismatched properties", () => {
    const unknownProp = { ...basePreset(), props: { doesNotExist: "abc" } };
    expect(validateManifestObject(unknownProp).valid).toBe(false);

    const badColor = { ...basePreset(), props: { accent: "not-a-hex" } };
    expect(validateManifestObject(badColor).valid).toBe(false);

    const badSelect = { ...basePreset(), props: { background: "neon-rainbow" } };
    expect(validateManifestObject(badSelect).valid).toBe(false);
  });

  it("rejects missing license and invalid semantic versions", () => {
    const noLicense = { ...basePreset(), license: "" };
    expect(validateManifestObject(noLicense).valid).toBe(false);

    const badVer = { ...basePreset(), version: "1.0" };
    expect(validateManifestObject(badVer).valid).toBe(false);
  });

  it("detects unsupported schema version", () => {
    const futureSchema = basePreset();
    futureSchema.schemaVersion = "2.0.0";
    futureSchema.compatibility.schemaVersion = "2.0.0";
    const res = validateManifestObject(futureSchema);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === "UNSUPPORTED_SCHEMA")).toBe(true);
  });

  it("rejects duplicate artifact IDs and duplicate slugs in registry index", () => {
    const idx = baseIndex();
    idx.artifacts.push(structuredClone(idx.artifacts[0]!));
    idx.artifactCount = idx.artifacts.length;
    const res = validateRegistryIndex(idx);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === "DUPLICATE_ID")).toBe(true);
    expect(res.issues.some((i) => i.code === "DUPLICATE_SLUG")).toBe(true);
  });

  it("rejects excessive manifest and registry index sizes", () => {
    const hugeManifest = JSON.stringify({ ...basePreset(), description: "x".repeat(70_000) });
    const mRes = validateManifestJson(hugeManifest);
    expect(mRes.valid).toBe(false);
    expect(mRes.issues[0]?.code).toBe("MAX_SIZE_EXCEEDED");

    const hugeIndex = JSON.stringify({ ...baseIndex(), description: "x".repeat(550_000) });
    const iRes = validateRegistryIndex(hugeIndex);
    expect(iRes.valid).toBe(false);
    expect(iRes.issues[0]?.code).toBe("MAX_SIZE_EXCEEDED");
  });

  it("detects compatibility failures and distinguishes all 6 artifact statuses", () => {
    const compatFail = evaluateCompatibility(
      {
        schemaVersion: "1.0.0",
        minCoreVersion: "9.0.0",
        rendererVersion: "0.1.0",
        registryVersion: "0.1.0",
      },
      ["profile-hero"],
      DEFAULT_COMPATIBILITY_ENV,
    );
    expect(compatFail.compatible).toBe(false);
    expect(compatFail.breakingChange).toBe(true);

    const compatOk = evaluateCompatibility(
      {
        schemaVersion: "1.0.0",
        minCoreVersion: "0.1.0",
        rendererVersion: "0.1.0",
        registryVersion: "0.1.0",
      },
      ["profile-hero"],
      DEFAULT_COMPATIBILITY_ENV,
    );
    expect(compatOk.compatible).toBe(true);

    expect(resolveArtifactStatus({ available: false, compatibility: compatOk })).toBe(
      "unavailable",
    );
    expect(resolveArtifactStatus({ available: true, compatibility: compatFail })).toBe(
      "incompatible",
    );
    expect(
      resolveArtifactStatus({
        available: true,
        compatibility: compatOk,
        deprecated: { deprecated: true, message: "Use v2" },
      }),
    ).toBe("deprecated");
    expect(
      resolveArtifactStatus({
        available: true,
        compatibility: compatOk,
        registryVersion: "1.2.0",
        installed: {
          registrySource: "local",
          registryId: "devblocks-examples",
          artifactId: "community.neon-profile",
          version: "1.0.0",
          type: "component-preset",
          sha256: "a".repeat(64),
          installedAt: "2026-12-01T00:00:00Z",
          compatibility: SAMPLE_PRESETS[0]!.compatibility,
          localManifestPath: ".devblocks/community/community.neon-profile.manifest.json",
          integrityNote: "note",
        },
      }),
    ).toBe("update-available");
    expect(
      resolveArtifactStatus({
        available: true,
        compatibility: compatOk,
        registryVersion: "1.0.0",
        installed: {
          registrySource: "local",
          registryId: "devblocks-examples",
          artifactId: "community.neon-profile",
          version: "1.0.0",
          type: "component-preset",
          sha256: "a".repeat(64),
          installedAt: "2026-12-01T00:00:00Z",
          compatibility: SAMPLE_PRESETS[0]!.compatibility,
          localManifestPath: ".devblocks/community/community.neon-profile.manifest.json",
          integrityNote: "note",
        },
      }),
    ).toBe("installed");
    expect(resolveArtifactStatus({ available: true, compatibility: compatOk })).toBe("available");
  });

  it("supports discovery search, filtering, and pagination", () => {
    const items = indexToDiscoveredArtifacts([SAMPLE_REGISTRY_INDEX]);
    expect(filterDiscoveredArtifacts(items, { q: "neon" }).items.map((i) => i.entry.id)).toEqual([
      "community.neon-profile",
    ]);
    expect(filterDiscoveredArtifacts(items, { type: "composition" }).total).toBe(
      SAMPLE_COMPOSITIONS.length,
    );
    expect(filterDiscoveredArtifacts(items, { theme: "cyberpunk" }).total).toBeGreaterThanOrEqual(
      3,
    );
    const paged = filterDiscoveredArtifacts(items, { page: 2, pageSize: 2 });
    expect(paged.items).toHaveLength(2);
    expect(paged.totalPages).toBe(3);
  });
});
