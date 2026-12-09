import {
  evaluateCompatibility,
  resolveArtifactStatus,
  DEFAULT_COMPATIBILITY_ENV,
  type CompatibilityEnvironment,
} from "../compatibility/index.ts";
import type {
  ArtifactStatus,
  LockfileEntry,
  RegistryIndex,
  RegistryIndexEntry,
} from "../types/index.ts";

export interface DiscoveredArtifact {
  entry: RegistryIndexEntry;
  registryId: string;
  registryName: string;
  status: ArtifactStatus;
  compatibilityReasons: string[];
  installedVersion?: string | undefined;
}

export interface DiscoveryFilterOptions {
  q?: string | undefined;
  category?: string | undefined;
  theme?: string | undefined;
  type?: "all" | "component-preset" | "composition" | undefined;
  status?: "all" | ArtifactStatus | undefined;
  registryId?: string | undefined;
  sort?: "name" | "id" | "version" | undefined;
  page?: number | undefined;
  pageSize?: number | undefined;
}

export interface DiscoveryPageResult {
  items: DiscoveredArtifact[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function indexToDiscoveredArtifacts(
  indexes: RegistryIndex[],
  installedByArtifactId: ReadonlyMap<string, LockfileEntry> = new Map(),
  env: CompatibilityEnvironment = DEFAULT_COMPATIBILITY_ENV,
): DiscoveredArtifact[] {
  const out: DiscoveredArtifact[] = [];
  for (const idx of indexes) {
    for (const entry of idx.artifacts) {
      const renderers =
        entry.type === "component-preset"
          ? entry.renderer
            ? [entry.renderer]
            : []
          : (entry.renderers ?? []);
      const compat = evaluateCompatibility(entry.compatibility, renderers, env);
      const installed = installedByArtifactId.get(entry.id);
      const status = resolveArtifactStatus({
        available: true,
        compatibility: compat,
        deprecated: entry.deprecated,
        installed,
        registryVersion: entry.version,
      });
      out.push({
        entry,
        registryId: idx.id,
        registryName: idx.name,
        status,
        compatibilityReasons: compat.reasons,
        ...(installed ? { installedVersion: installed.version } : {}),
      });
    }
  }
  return out;
}

export function filterDiscoveredArtifacts(
  items: DiscoveredArtifact[],
  opts: DiscoveryFilterOptions = {},
): DiscoveryPageResult {
  const q = (opts.q ?? "").trim().toLowerCase();
  const category = opts.category ?? "all";
  const theme = opts.theme ?? "all";
  const type = opts.type ?? "all";
  const status = opts.status ?? "all";
  const registryId = opts.registryId ?? "all";
  const sort = opts.sort ?? "name";

  const filtered = items.filter((item) => {
    const e = item.entry;
    if (category !== "all" && e.category !== category) return false;
    if (type !== "all" && e.type !== type) return false;
    if (status !== "all" && item.status !== status) return false;
    if (registryId !== "all" && item.registryId !== registryId) return false;
    if (theme !== "all" && e.supportedThemes !== "all" && !e.supportedThemes.includes(theme))
      return false;
    if (!q) return true;
    const hay = [
      e.id,
      e.slug,
      e.name,
      e.description,
      e.category,
      e.author.name,
      e.author.handle ?? "",
      ...e.keywords,
      ...(e.renderer ? [e.renderer] : []),
      ...(e.renderers ?? []),
    ]
      .join(" ")
      .toLowerCase();
    return q.split(/\s+/).every((word) => hay.includes(word));
  });

  const sorted = [...filtered];
  if (sort === "id") sorted.sort((a, b) => a.entry.id.localeCompare(b.entry.id));
  else if (sort === "version")
    sorted.sort((a, b) => b.entry.version.localeCompare(a.entry.version));
  else sorted.sort((a, b) => a.entry.name.localeCompare(b.entry.name));

  const pageSize = Math.max(1, Math.min(100, opts.pageSize ?? 24));
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(totalPages, opts.page ?? 1));
  const start = (page - 1) * pageSize;
  return {
    items: sorted.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  };
}
