import { useSyncExternalStore } from "react";
import {
  RegistryClient,
  SAMPLE_COMMUNITY_MANIFESTS,
  SAMPLE_REGISTRY_INDEX,
  evaluateCompatibility,
  indexToDiscoveredArtifacts,
  resolveSampleArtifact,
  serializeManifestCanonical,
  sha256Hex,
  validateManifestJson,
  validateRegistryUrl,
  type CommunityArtifactManifest,
  type DiscoveredArtifact,
  type LockfileEntry,
  type RegistryIndex,
  type RegistryIndexEntry,
} from "@devblocks/registry";

const COMMUNITY_REGISTRIES_KEY = "devblocks.community.registries.v1";
const COMMUNITY_INSTALLED_KEY = "devblocks.community.installed.v1";

interface BrowserRegistrySource {
  id: string;
  name: string;
  url: string;
  addedAt: string;
  fetchedAt?: string | undefined;
  stale?: boolean | undefined;
  error?: string | undefined;
  index?: RegistryIndex | undefined;
}

interface InstalledCommunityArtifact {
  manifest: CommunityArtifactManifest;
  sha256: string;
  installedAt: string;
  registryId: string;
  registrySource: string;
}

interface CommunityState {
  registries: BrowserRegistrySource[];
  installed: InstalledCommunityArtifact[];
}

const EMPTY_STATE: CommunityState = { registries: [], installed: [] };

const sharedClient = new RegistryClient({ timeoutMs: 8_000, cacheTtlMs: 5 * 60_000 });
const listeners = new Set<() => void>();
let cachedState: CommunityState | null = null;

function readJson(key: string): unknown {
  try {
    if (typeof localStorage === "undefined") return undefined;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

function writeJson(key: string, val: unknown): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Storage full or disabled
  }
}

function loadState(): CommunityState {
  if (cachedState) return cachedState;
  const rawRegistries = readJson(COMMUNITY_REGISTRIES_KEY);
  const rawInstalled = readJson(COMMUNITY_INSTALLED_KEY);
  const registries: BrowserRegistrySource[] = Array.isArray(rawRegistries) ? rawRegistries : [];
  const installed: InstalledCommunityArtifact[] = Array.isArray(rawInstalled)
    ? rawInstalled.filter((item): item is InstalledCommunityArtifact => {
        if (!item || typeof item !== "object" || !("manifest" in item)) return false;
        const v = validateManifestJson(
          serializeManifestCanonical((item as InstalledCommunityArtifact).manifest),
        );
        return v.valid;
      })
    : [];
  for (const r of registries) {
    if (r.index) {
      const ts = r.fetchedAt ? Date.parse(r.fetchedAt) : Date.now();
      sharedClient.seedIndexCache({
        url: r.url,
        data: r.index,
        rawText: JSON.stringify(r.index),
        fetchedAt: Number.isFinite(ts) ? ts : Date.now(),
        expiresAt: (Number.isFinite(ts) ? ts : Date.now()) + 5 * 60_000,
      });
    }
  }
  cachedState = { registries, installed };
  return cachedState;
}

function updateState(next: CommunityState): void {
  cachedState = next;
  writeJson(COMMUNITY_REGISTRIES_KEY, next.registries);
  writeJson(COMMUNITY_INSTALLED_KEY, next.installed);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === COMMUNITY_REGISTRIES_KEY || e.key === COMMUNITY_INSTALLED_KEY) {
      cachedState = null;
      listener();
    }
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

export function useCommunityStore(): CommunityState {
  return useSyncExternalStore(subscribe, loadState, () => EMPTY_STATE);
}

export function useInstalledCommunity(): InstalledCommunityArtifact[] {
  return useCommunityStore().installed;
}

function getInstalledCommunityManifest(artifactId: string): CommunityArtifactManifest | undefined {
  return loadState().installed.find((i) => i.manifest.id === artifactId)?.manifest;
}

export function getAvailableCommunityArtifacts(): DiscoveredArtifact[] {
  const state = loadState();
  const indexes: RegistryIndex[] = [SAMPLE_REGISTRY_INDEX];
  for (const r of state.registries) {
    if (r.index) indexes.push(r.index);
  }
  const lockMap = new Map<string, LockfileEntry>(
    state.installed.map((item) => [
      item.manifest.id,
      {
        registrySource: item.registrySource,
        registryId: item.registryId,
        artifactId: item.manifest.id,
        version: item.manifest.version,
        type: item.manifest.type,
        sha256: item.sha256,
        installedAt: item.installedAt,
        compatibility: item.manifest.compatibility,
        localManifestPath: `${item.manifest.id}.manifest.json`,
        integrityNote:
          "SHA-256 verifies content consistency against the referenced index, not publisher identity.",
      },
    ]),
  );
  return indexToDiscoveredArtifacts(indexes, lockMap);
}

export async function addRemoteRegistrySource(
  name: string,
  url: string,
): Promise<{ ok: true; source: BrowserRegistrySource } | { ok: false; error: string }> {
  const urlCheck = validateRegistryUrl(url);
  if (!urlCheck.ok) return { ok: false, error: urlCheck.error };
  const cleanUrl = urlCheck.url.toString();
  const res = await sharedClient.fetchIndex(cleanUrl, { refresh: true, allowStaleOnError: false });
  if (!res.ok) return { ok: false, error: res.error };

  const cur = loadState();
  const source: BrowserRegistrySource = {
    id: res.data.id,
    name: name.trim() || res.data.name,
    url: cleanUrl,
    addedAt: new Date().toISOString(),
    fetchedAt: new Date(res.fetchedAt).toISOString(),
    stale: false,
    index: res.data,
  };
  const nextRegistries = [
    ...cur.registries.filter((r) => r.url !== cleanUrl && r.id !== source.id),
    source,
  ];
  updateState({ ...cur, registries: nextRegistries });
  return { ok: true, source };
}

export function removeRemoteRegistrySource(url: string): void {
  const cur = loadState();
  sharedClient.invalidateCache(url);
  updateState({ ...cur, registries: cur.registries.filter((r) => r.url !== url) });
}

export async function refreshRemoteRegistries(): Promise<{ failed: string[] }> {
  const cur = loadState();
  const failed: string[] = [];
  const next: BrowserRegistrySource[] = [];
  for (const r of cur.registries) {
    const res = await sharedClient.fetchIndex(r.url, { refresh: true, allowStaleOnError: true });
    if (res.ok) {
      next.push({
        ...r,
        id: res.data.id,
        fetchedAt: new Date(res.fetchedAt).toISOString(),
        stale: res.stale,
        error: res.warning,
        index: res.data,
      });
      if (res.stale) failed.push(r.name);
    } else {
      failed.push(r.name);
      next.push({ ...r, stale: true, error: res.error });
    }
  }
  updateState({ ...cur, registries: next });
  return { failed };
}

/** Lazily retrieves and validates a full manifest (from local sample, installed cache, or HTTPS registry). */
export async function resolveCommunityManifest(artifactId: string): Promise<
  | {
      ok: true;
      manifest: CommunityArtifactManifest;
      sha256: string;
      registrySource: string;
      stale: boolean;
    }
  | { ok: false; error: string }
> {
  const cur = loadState();
  const installed = cur.installed.find((i) => i.manifest.id === artifactId);
  const sample = resolveSampleArtifact(artifactId);

  for (const r of cur.registries) {
    const entry = r.index?.artifacts.find(
      (a: RegistryIndexEntry) => a.id === artifactId || a.slug === artifactId,
    );
    if (!entry) continue;
    const fetched = await sharedClient.fetchManifest(r.url, entry, { allowStaleOnError: true });
    if (fetched.ok) {
      return {
        ok: true,
        manifest: fetched.data,
        sha256: sha256Hex(fetched.rawText),
        registrySource: r.url,
        stale: fetched.stale,
      };
    }
    if (installed) {
      return {
        ok: true,
        manifest: installed.manifest,
        sha256: installed.sha256,
        registrySource: installed.registrySource,
        stale: true,
      };
    }
    return { ok: false, error: fetched.error };
  }

  if (sample) {
    return {
      ok: true,
      manifest: sample,
      sha256: sha256Hex(serializeManifestCanonical(sample)),
      registrySource: "local://devblocks-examples",
      stale: false,
    };
  }

  if (installed) {
    return {
      ok: true,
      manifest: installed.manifest,
      sha256: installed.sha256,
      registrySource: installed.registrySource,
      stale: true,
    };
  }

  return { ok: false, error: `Artifact "${artifactId}" is unavailable.` };
}

export function installCommunityManifest(
  manifest: CommunityArtifactManifest,
  sha256: string,
  registrySource: string,
): { ok: true } | { ok: false; error: string } {
  const renderers =
    manifest.type === "component-preset"
      ? [manifest.renderer]
      : manifest.components.map((c) => c.renderer);
  const compat = evaluateCompatibility(manifest.compatibility, renderers);
  if (!compat.compatible) {
    return { ok: false, error: compat.reasons.join(" ") };
  }
  const cur = loadState();
  const nextItem: InstalledCommunityArtifact = {
    manifest,
    sha256,
    installedAt: new Date().toISOString(),
    registryId: manifest.origin.registryId,
    registrySource,
  };
  const next = [...cur.installed.filter((i) => i.manifest.id !== manifest.id), nextItem];
  updateState({ ...cur, installed: next });
  return { ok: true };
}

export function uninstallCommunityManifest(artifactId: string): void {
  const cur = loadState();
  updateState({ ...cur, installed: cur.installed.filter((i) => i.manifest.id !== artifactId) });
}

export function findCommunityManifestSync(
  artifactId: string,
): CommunityArtifactManifest | undefined {
  const installed = getInstalledCommunityManifest(artifactId);
  if (installed) return installed;
  return SAMPLE_COMMUNITY_MANIFESTS.find((m) => m.id === artifactId || m.slug === artifactId);
}
