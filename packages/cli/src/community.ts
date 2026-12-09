import { lstat, unlink } from "node:fs/promises";
import path from "node:path";
import {
  DEFAULT_COMPATIBILITY_ENV,
  INTEGRITY_NOTE,
  MAX_MANIFEST_BYTES,
  MAX_REGISTRY_INDEX_BYTES,
  RegistryClient,
  SAMPLE_COMMUNITY_MANIFESTS,
  SAMPLE_REGISTRY_INDEX,
  SLUG_REGEX,
  compareSemver,
  evaluateCompatibility,
  filterDiscoveredArtifacts,
  getSampleIndexEntry,
  indexToDiscoveredArtifacts,
  isUpdateBreaking,
  lockfileSchema,
  configuredRegistriesFileSchema,
  resolveArtifactStatus,
  resolveSampleArtifact,
  resolveTrustedRenderer,
  serializeManifestCanonical,
  sha256Hex,
  validateManifestJson,
  validateRegistryBundle,
  validateRegistryIndex,
  validateRegistryUrl,
  type CommunityArtifactManifest,
  type CompatibilityReport,
  type ConfiguredRegistrySource,
  type DevBlocksLockfile,
  type LockfileEntry,
  type RegistryIndex,
  type RegistryIndexEntry,
  type ValidationIssueDetail,
} from "@devblocks/registry";
import type { ComponentConfiguration, ComponentManifest } from "@devblocks/core";
import {
  CONFIG_FILE,
  MAX_COMPONENTS,
  parseConfigText,
  serializeConfig,
  type ComponentEntry,
  type DevBlocksProjectConfig,
} from "./config.ts";
import {
  exists,
  readSmallText,
  resolveInside,
  toPosixRel,
  UnsafePathError,
  writeText,
} from "./fs-safe.ts";
import type { GlobalOptions, Io } from "./output.ts";
import { Reporter } from "./output.ts";

export interface CliCtx {
  io: Io;
  opts: GlobalOptions;
  r: Reporter;
}

export const LOCKFILE_FILE = "devblocks.lock.json";
export const REGISTRIES_FILE = ".devblocks/registries.json";
export const REGISTRY_CACHE_DIR = ".devblocks/cache";
export const COMMUNITY_DIR = ".devblocks/community";

interface CachedIndexFile {
  url: string;
  fetchedAt: string;
  index: RegistryIndex;
}

export function isCommunitySpecifier(id: string): boolean {
  return id.includes(":") || id.includes(".");
}

function parseArtifactSpecifier(raw: string): {
  registryHint?: string | undefined;
  artifactId: string;
} {
  const colon = raw.indexOf(":");
  if (colon > 0) {
    return {
      registryHint: raw.slice(0, colon),
      artifactId: raw.slice(colon + 1),
    };
  }
  return { artifactId: raw };
}

async function confirmAction(ctx: CliCtx, question: string, fallback: boolean): Promise<boolean> {
  if (ctx.opts.yes) return true;
  if (!ctx.io.interactive || !ctx.io.prompt) return fallback;
  return ctx.io.prompt.confirm(question, fallback);
}

// ───────────────────────── Safe State Files ─────────────────────────

export async function readLockfile(root: string): Promise<DevBlocksLockfile> {
  const target = await resolveInside(root, LOCKFILE_FILE, "lockfile");
  const text = await readSmallText(target);
  if (text === null) return { lockfileVersion: 1, entries: [] };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(`${LOCKFILE_FILE} is not valid JSON.`);
  }
  const parsed = lockfileSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      `${LOCKFILE_FILE} failed validation: ${parsed.error.issues.map((i) => i.message).join("; ")}`,
    );
  }
  return parsed.data as DevBlocksLockfile;
}

export async function writeLockfile(root: string, lockfile: DevBlocksLockfile): Promise<void> {
  const target = await resolveInside(root, LOCKFILE_FILE, "lockfile");
  await writeText(target, JSON.stringify(lockfile, null, 2) + "\n", undefined, {
    root,
    allowedExtensions: [".json"],
    validate: (text) => {
      const parsed = lockfileSchema.safeParse(JSON.parse(text));
      if (!parsed.success)
        throw new UnsafePathError(`${LOCKFILE_FILE} failed lockfile validation.`);
    },
  });
}

export async function readConfiguredRegistries(
  root: string,
): Promise<{ version: 1; registries: ConfiguredRegistrySource[] }> {
  const target = await resolveInside(root, REGISTRIES_FILE, "registries config");
  const text = await readSmallText(target);
  if (text === null) return { version: 1, registries: [] };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(`${REGISTRIES_FILE} is not valid JSON.`);
  }
  const parsed = configuredRegistriesFileSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      `${REGISTRIES_FILE} failed validation: ${parsed.error.issues.map((i) => i.message).join("; ")}`,
    );
  }
  return parsed.data;
}

async function writeConfiguredRegistries(
  root: string,
  registries: ConfiguredRegistrySource[],
): Promise<void> {
  const target = await resolveInside(root, REGISTRIES_FILE, "registries config");
  await writeText(target, JSON.stringify({ version: 1, registries }, null, 2) + "\n", undefined, {
    root,
    allowedExtensions: [".json"],
    validate: (text) => {
      const parsed = configuredRegistriesFileSchema.safeParse(JSON.parse(text));
      if (!parsed.success)
        throw new UnsafePathError(`${REGISTRIES_FILE} failed registries config validation.`);
    },
  });
}

async function readCachedIndex(
  root: string,
  registryName: string,
): Promise<CachedIndexFile | null> {
  if (!SLUG_REGEX.test(registryName)) return null;
  const target = await resolveInside(
    root,
    `${REGISTRY_CACHE_DIR}/${registryName}.index.json`,
    "registry cache",
  );
  const text = await readSmallText(target, MAX_REGISTRY_INDEX_BYTES + 4096);
  if (text === null) return null;
  try {
    const parsed = JSON.parse(text) as CachedIndexFile;
    const check = validateRegistryIndex(parsed.index);
    if (!check.valid || !check.index) return null;
    return { url: parsed.url, fetchedAt: parsed.fetchedAt, index: check.index };
  } catch {
    return null;
  }
}

async function writeCachedIndex(
  root: string,
  registryName: string,
  payload: CachedIndexFile,
): Promise<void> {
  if (!SLUG_REGEX.test(registryName)) {
    throw new UnsafePathError(`Invalid registry cache name “${registryName}”.`);
  }
  const target = await resolveInside(
    root,
    `${REGISTRY_CACHE_DIR}/${registryName}.index.json`,
    "registry cache",
  );
  await writeText(
    target,
    JSON.stringify(payload, null, 2) + "\n",
    MAX_REGISTRY_INDEX_BYTES + 4096,
    {
      root,
      allowedExtensions: [".index.json"],
      validate: (text) => {
        const parsed = JSON.parse(text) as CachedIndexFile;
        const check = validateRegistryIndex(parsed.index);
        if (!check.valid) throw new UnsafePathError("Refusing to cache an invalid registry index.");
      },
    },
  );
}

async function removeFileSafe(root: string, relPath: string, label: string): Promise<void> {
  const target = await resolveInside(root, relPath, label);
  try {
    const st = await lstat(target);
    if (st.isSymbolicLink())
      throw new Error(`${relPath} is a symlink; DevBlocks will not remove it.`);
    if (st.isFile()) await unlink(target);
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code === "ENOENT") return;
    throw e;
  }
}

export async function readInstalledCommunityManifest(
  root: string,
  artifactId: string,
  expectedSha256?: string,
): Promise<
  { ok: true; manifest: CommunityArtifactManifest; rawText: string } | { ok: false; error: string }
> {
  const rel = `${COMMUNITY_DIR}/${artifactId}.manifest.json`;
  const target = await resolveInside(root, rel, "community manifest");
  const text = await readSmallText(target, MAX_MANIFEST_BYTES);
  if (text === null) {
    return { ok: false, error: `Installed manifest for "${artifactId}" is missing at ${rel}.` };
  }
  const validated = validateManifestJson(text, { expectedSha256 });
  if (!validated.valid || !validated.manifest) {
    return {
      ok: false,
      error: `Installed manifest "${artifactId}" failed validation: ${validated.issues.map((i) => i.message).join("; ")}`,
    };
  }
  return { ok: true, manifest: validated.manifest, rawText: text };
}

// ───────────────────────── Offline Project Expansion ─────────────────────────

export interface RenderUnit {
  entryId: string;
  artifactType: "built-in" | "component-preset" | "composition";
  component: ComponentManifest;
  fileSlug: string;
  props: ComponentConfiguration;
  themeId: string;
}

export interface ProjectExpansionResult {
  units: RenderUnit[];
  issues: { severity: "error" | "warning"; where: string; message: string }[];
}

/**
 * Expands config.components offline using built-in components + lockfile-pinned local manifests.
 * Never contacts any remote registry.
 */
export async function expandProjectComponentsOffline(
  root: string,
  config: DevBlocksProjectConfig,
  resolveBuiltIn: (idOrSlug: string) => ComponentManifest | undefined,
): Promise<ProjectExpansionResult> {
  const units: RenderUnit[] = [];
  const issues: { severity: "error" | "warning"; where: string; message: string }[] = [];
  let lockfile: DevBlocksLockfile | null = null;

  for (const [i, entry] of config.components.entries()) {
    const where = `components[${i}] (${entry.id})`;
    const builtIn = resolveBuiltIn(entry.id);
    if (builtIn) {
      units.push({
        entryId: entry.id,
        artifactType: "built-in",
        component: builtIn,
        fileSlug: builtIn.meta.slug,
        props: entry.props,
        themeId: entry.theme ?? config.theme,
      });
      continue;
    }

    if (!isCommunitySpecifier(entry.id)) {
      issues.push({ severity: "error", where, message: `Unknown component “${entry.id}”.` });
      continue;
    }

    if (!lockfile) {
      try {
        lockfile = await readLockfile(root);
      } catch (e) {
        issues.push({
          severity: "error",
          where,
          message: e instanceof Error ? e.message : String(e),
        });
        continue;
      }
    }

    const lockEntry = lockfile.entries.find((e) => e.artifactId === entry.id);
    if (!lockEntry) {
      issues.push({
        severity: "error",
        where,
        message: `Community artifact “${entry.id}” is not pinned in ${LOCKFILE_FILE}. Run \`devblocks add community:${entry.id}\`.`,
      });
      continue;
    }

    const loaded = await readInstalledCommunityManifest(root, entry.id, lockEntry.sha256);
    if (!loaded.ok) {
      issues.push({ severity: "error", where, message: loaded.error });
      continue;
    }

    const manifest = loaded.manifest;
    if (manifest.deprecated?.deprecated) {
      issues.push({
        severity: "warning",
        where,
        message: `Deprecated artifact: ${manifest.deprecated.message}`,
      });
    }

    if (manifest.type === "component-preset") {
      const target = resolveTrustedRenderer(manifest.renderer);
      if (!target) {
        issues.push({
          severity: "error",
          where,
          message: `Untrusted renderer “${manifest.renderer}”.`,
        });
        continue;
      }
      units.push({
        entryId: entry.id,
        artifactType: "component-preset",
        component: target,
        fileSlug: manifest.slug,
        props: { ...manifest.props, ...entry.props },
        themeId: entry.theme ?? manifest.defaultTheme ?? config.theme,
      });
    } else {
      for (const [idx, item] of manifest.components.entries()) {
        const target = resolveTrustedRenderer(item.renderer);
        if (!target) {
          issues.push({
            severity: "error",
            where,
            message: `Untrusted renderer “${item.renderer}” at item ${idx}.`,
          });
          continue;
        }
        const allowedKeys = new Set(target.properties.map((p) => p.key));
        const scopedOverrides: ComponentConfiguration = {};
        for (const [k, v] of Object.entries(entry.props)) {
          if (allowedKeys.has(k)) scopedOverrides[k] = v;
        }
        units.push({
          entryId: entry.id,
          artifactType: "composition",
          component: target,
          fileSlug: `${manifest.slug}-${idx + 1}-${target.meta.slug}`,
          props: { ...item.props, ...scopedOverrides },
          themeId: entry.theme ?? item.theme ?? manifest.defaultTheme ?? config.theme,
        });
      }
    }
  }

  return { units, issues };
}

// ───────────────────────── Registry Management Commands ─────────────────────────

export async function registryList(ctx: CliCtx): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  const cfg = await readConfiguredRegistries(root);
  const rows = [];
  for (const r of cfg.registries) {
    const cached = await readCachedIndex(root, r.name);
    rows.push({
      name: r.name,
      url: r.url,
      enabled: r.enabled,
      addedAt: r.addedAt,
      cached: !!cached,
      cachedAt: cached?.fetchedAt ?? null,
      artifactCount: cached?.index.artifactCount ?? null,
    });
  }

  if (ctx.opts.json) {
    ctx.r.json({
      ok: true,
      builtInSampleRegistry: {
        id: SAMPLE_REGISTRY_INDEX.id,
        name: SAMPLE_REGISTRY_INDEX.name,
        artifactCount: SAMPLE_REGISTRY_INDEX.artifactCount,
        offline: true,
        sample: true,
      },
      registries: rows,
    });
    return 0;
  }

  ctx.r.info(
    `${ctx.r.c.bold("devblocks-examples")}  ${SAMPLE_REGISTRY_INDEX.name} ${ctx.r.c.dim(`(${SAMPLE_REGISTRY_INDEX.artifactCount} local examples · offline)`)}`,
  );
  if (!rows.length) {
    ctx.r.info(
      ctx.r.c.dim(
        "No remote community registries configured. Use `devblocks registry add <name> <https-url>`.",
      ),
    );
    return 0;
  }
  for (const r of rows) {
    const cacheText = r.cached
      ? `cached ${r.artifactCount} artifacts (${r.cachedAt})`
      : "not cached";
    ctx.r.info(`${ctx.r.c.bold(r.name)}  ${r.url} ${ctx.r.c.dim(`· ${cacheText}`)}`);
  }
  return 0;
}

export async function registryAdd(ctx: CliCtx, name: string, url: string): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  if (!SLUG_REGEX.test(name) || name === "community" || name === "devblocks-examples") {
    ctx.r.error(
      `Invalid registry name “${name}”. Use lowercase words joined by hyphens (and not reserved names).`,
    );
    return 1;
  }
  const urlCheck = validateRegistryUrl(url);
  if (!urlCheck.ok) {
    ctx.r.error(urlCheck.error);
    return 1;
  }
  const cleanUrl = urlCheck.url.toString();

  const cfg = await readConfiguredRegistries(root);
  const existingIdx = cfg.registries.findIndex((r) => r.name === name);
  if (existingIdx >= 0 && !ctx.opts.overwrite) {
    ctx.r.error(`Registry “${name}” is already configured. Pass --overwrite to replace it.`);
    return 1;
  }

  const client = new RegistryClient();
  ctx.r.step(`Fetching and validating registry index from ${cleanUrl}`);
  const fetched = await client.fetchIndex(cleanUrl, { refresh: true, allowStaleOnError: false });
  if (!fetched.ok) {
    ctx.r.error(`Failed to add registry “${name}”: ${fetched.error}`);
    ctx.r.json({ ok: false, code: fetched.code, error: fetched.error, issues: fetched.issues });
    return 1;
  }

  const entry: ConfiguredRegistrySource = {
    name,
    url: cleanUrl,
    addedAt: new Date().toISOString(),
    enabled: true,
  };
  const next = [...cfg.registries];
  if (existingIdx >= 0) next[existingIdx] = entry;
  else next.push(entry);

  if (!ctx.opts.dryRun) {
    await writeConfiguredRegistries(root, next);
    await writeCachedIndex(root, name, {
      url: cleanUrl,
      fetchedAt: new Date(fetched.fetchedAt).toISOString(),
      index: fetched.data,
    });
  }

  ctx.r.success(
    `${ctx.opts.dryRun ? "Would add" : "Added"} registry “${name}” (${fetched.data.artifactCount} artifacts).`,
  );
  ctx.r.json({
    ok: true,
    dryRun: ctx.opts.dryRun,
    registry: entry,
    index: {
      id: fetched.data.id,
      name: fetched.data.name,
      version: fetched.data.version,
      artifactCount: fetched.data.artifactCount,
    },
  });
  return 0;
}

export async function registryRemove(ctx: CliCtx, name: string): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  const cfg = await readConfiguredRegistries(root);
  const found = cfg.registries.some((r) => r.name === name);
  if (!found) {
    ctx.r.error(`Registry “${name}” is not configured.`);
    return 1;
  }
  const next = cfg.registries.filter((r) => r.name !== name);
  if (!ctx.opts.dryRun) {
    await writeConfiguredRegistries(root, next);
    await removeFileSafe(root, `${REGISTRY_CACHE_DIR}/${name}.index.json`, "registry cache");
  }
  ctx.r.success(`${ctx.opts.dryRun ? "Would remove" : "Removed"} registry “${name}”.`);
  ctx.r.json({ ok: true, dryRun: ctx.opts.dryRun, removed: name });
  return 0;
}

export async function registryUpdate(ctx: CliCtx, name?: string): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  const cfg = await readConfiguredRegistries(root);
  const targets = name
    ? cfg.registries.filter((r) => r.name === name)
    : cfg.registries.filter((r) => r.enabled);
  if (name && targets.length === 0) {
    ctx.r.error(`Registry “${name}” is not configured.`);
    return 1;
  }
  if (targets.length === 0) {
    ctx.r.info(
      "No remote registries configured. Local sample registry is always up to date offline.",
    );
    ctx.r.json({ ok: true, updated: [] });
    return 0;
  }

  const client = new RegistryClient();
  const results: {
    name: string;
    ok: boolean;
    artifactCount?: number;
    error?: string;
    staleFallback?: boolean;
  }[] = [];
  for (const r of targets) {
    ctx.r.step(`Updating ${r.name} (${r.url})`);
    const res = await client.fetchIndex(r.url, { refresh: true, allowStaleOnError: false });
    if (res.ok) {
      if (!ctx.opts.dryRun) {
        await writeCachedIndex(root, r.name, {
          url: r.url,
          fetchedAt: new Date(res.fetchedAt).toISOString(),
          index: res.data,
        });
      }
      ctx.r.success(`${r.name}: ${res.data.artifactCount} artifacts (v${res.data.version})`);
      results.push({ name: r.name, ok: true, artifactCount: res.data.artifactCount });
    } else {
      const cached = await readCachedIndex(root, r.name);
      ctx.r.error(`${r.name}: ${res.error}${cached ? " (existing cache retained as stale)" : ""}`);
      results.push({ name: r.name, ok: false, error: res.error, staleFallback: !!cached });
    }
  }

  const allOk = results.every((x) => x.ok);
  ctx.r.json({ ok: allOk, dryRun: ctx.opts.dryRun, results });
  return allOk ? 0 : 1;
}

export async function registryValidateDir(ctx: CliCtx, dirArg: string): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  let targetDir: string;
  try {
    targetDir = await resolveInside(root, dirArg, "registry directory");
  } catch (e) {
    ctx.r.error(e instanceof Error ? e.message : String(e));
    return 1;
  }

  const indexPath = path.join(targetDir, "registry.json");
  const singleManifestPath = path.join(targetDir, "manifest.json");
  const issues: ValidationIssueDetail[] = [];

  if (await exists(indexPath)) {
    const indexText = await readSmallText(indexPath, MAX_REGISTRY_INDEX_BYTES);
    if (indexText === null) {
      ctx.r.error(`Unable to read ${toPosixRel(root, indexPath)}.`);
      return 1;
    }
    const idxRes = validateRegistryIndex(indexText);
    issues.push(...idxRes.issues);
    if (idxRes.valid && idxRes.index) {
      const manifestMap: Record<string, string> = {};
      for (const entry of idxRes.index.artifacts) {
        try {
          const mFull = await resolveInside(
            targetDir,
            entry.manifestPath,
            `manifestPath (${entry.id})`,
          );
          const mText = await readSmallText(mFull, MAX_MANIFEST_BYTES);
          if (mText !== null) manifestMap[entry.manifestPath] = mText;
        } catch (e) {
          issues.push({
            severity: "error",
            path: entry.manifestPath,
            code: "UNSAFE_MANIFEST_PATH",
            message: e instanceof Error ? e.message : String(e),
          });
        }
      }
      issues.push(...validateRegistryBundle(idxRes.index, manifestMap));
    }
    const errors = issues.filter((i) => i.severity === "error");
    for (const i of issues) {
      if (i.severity === "error") ctx.r.error(`${i.path}: [${i.code}] ${i.message}`);
      else ctx.r.warn(`${i.path}: [${i.code}] ${i.message}`);
    }
    if (!errors.length) {
      ctx.r.success(
        `Validated registry directory ${toPosixRel(root, targetDir)} (${idxRes.index?.artifactCount ?? 0} artifacts).`,
      );
    } else {
      ctx.r.error(`Registry validation failed with ${errors.length} error(s).`);
    }
    ctx.r.json({
      ok: errors.length === 0,
      mode: "registry",
      artifactCount: idxRes.index?.artifactCount ?? 0,
      issues,
    });
    return errors.length ? 1 : 0;
  }

  if (await exists(singleManifestPath)) {
    const mText = await readSmallText(singleManifestPath, MAX_MANIFEST_BYTES);
    if (mText === null) {
      ctx.r.error(`Unable to read ${toPosixRel(root, singleManifestPath)}.`);
      return 1;
    }
    const res = validateManifestJson(mText);
    issues.push(...res.issues);
    for (const i of issues) {
      if (i.severity === "error") ctx.r.error(`${i.path}: [${i.code}] ${i.message}`);
      else ctx.r.warn(`${i.path}: [${i.code}] ${i.message}`);
    }
    const errors = issues.filter((i) => i.severity === "error");
    if (!errors.length && res.manifest) {
      ctx.r.success(
        `Validated manifest ${res.manifest.id} v${res.manifest.version} (sha256: ${res.sha256?.slice(0, 12)}…).`,
      );
    } else {
      ctx.r.error(`Manifest validation failed with ${errors.length} error(s).`);
    }
    ctx.r.json({ ok: errors.length === 0, mode: "manifest", sha256: res.sha256, issues });
    return errors.length ? 1 : 0;
  }

  ctx.r.error(`No registry.json or manifest.json found inside ${toPosixRel(root, targetDir)}.`);
  ctx.r.json({
    ok: false,
    issues: [
      {
        severity: "error",
        path: dirArg,
        code: "NOT_FOUND",
        message: "No registry.json or manifest.json found.",
      },
    ],
  });
  return 1;
}

// ───────────────────────── Discovery & Inspection ─────────────────────────

interface LoadedRegistryPool {
  indexes: RegistryIndex[];
  sourceUrlByRegistryId: Map<string, string>;
  registryNameById: Map<string, string>;
}

async function loadAvailableRegistriesOffline(root: string): Promise<LoadedRegistryPool> {
  const cfg = await readConfiguredRegistries(root);
  const indexes: RegistryIndex[] = [SAMPLE_REGISTRY_INDEX];
  const sourceUrlByRegistryId = new Map<string, string>([
    [SAMPLE_REGISTRY_INDEX.id, "local://devblocks-examples"],
  ]);
  const registryNameById = new Map<string, string>([[SAMPLE_REGISTRY_INDEX.id, "community"]]);

  for (const r of cfg.registries) {
    if (!r.enabled) continue;
    const cached = await readCachedIndex(root, r.name);
    if (cached) {
      indexes.push(cached.index);
      sourceUrlByRegistryId.set(cached.index.id, r.url);
      registryNameById.set(cached.index.id, r.name);
    }
  }
  return { indexes, sourceUrlByRegistryId, registryNameById };
}

export async function listCommunity(ctx: CliCtx): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  const pool = await loadAvailableRegistriesOffline(root);
  const lockfile = await readLockfile(root);
  const installedMap = new Map(lockfile.entries.map((e) => [e.artifactId, e]));
  const items = indexToDiscoveredArtifacts(pool.indexes, installedMap);

  if (ctx.opts.json) {
    ctx.r.json({ ok: true, artifacts: items });
    return 0;
  }

  if (!items.length) {
    ctx.r.info("No community artifacts available.");
    return 0;
  }

  const w = Math.max(...items.map((i) => i.entry.id.length));
  for (const item of items) {
    const tag = item.entry.sample ? ctx.r.c.dim(" [example]") : "";
    const status = ctx.r.c.dim(` · ${item.status}`);
    ctx.r.info(
      `${ctx.r.c.bold(item.entry.id.padEnd(w))}  ${item.entry.name} ${ctx.r.c.dim(`v${item.entry.version} · ${item.entry.type} · ${item.entry.license}`)}${status}${tag}`,
    );
    ctx.r.info(`${" ".repeat(w)}  ${item.entry.description}`);
  }
  return 0;
}

export async function searchCommunity(
  ctx: CliCtx,
  query: string,
  opts: { category?: string; theme?: string; type?: "all" | "component-preset" | "composition" },
): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  const pool = await loadAvailableRegistriesOffline(root);
  const lockfile = await readLockfile(root);
  const installedMap = new Map(lockfile.entries.map((e) => [e.artifactId, e]));
  const all = indexToDiscoveredArtifacts(pool.indexes, installedMap);
  const page = filterDiscoveredArtifacts(all, {
    q: query,
    category: opts.category ?? "all",
    theme: opts.theme ?? "all",
    type: opts.type ?? "all",
    pageSize: 50,
  });

  if (ctx.opts.json) {
    ctx.r.json({ ok: true, query, total: page.total, items: page.items });
    return 0;
  }

  if (!page.items.length) {
    ctx.r.info(`No community artifacts matched “${query}”.`);
    return 0;
  }

  for (const item of page.items) {
    ctx.r.info(
      `${ctx.r.c.bold(item.entry.id)} ${ctx.r.c.dim(`v${item.entry.version} · ${item.entry.type} · ${item.status}`)} — ${item.entry.description}`,
    );
  }
  return 0;
}

export async function inspectArtifact(ctx: CliCtx, rawId: string): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  const { artifactId } = parseArtifactSpecifier(rawId);
  const pool = await loadAvailableRegistriesOffline(root);
  const lockfile = await readLockfile(root);
  const installed = lockfile.entries.find(
    (e) => e.artifactId === artifactId || e.artifactId === rawId,
  );

  let foundIndex: RegistryIndex | undefined;
  let foundEntry: RegistryIndexEntry | undefined;
  for (const idx of pool.indexes) {
    const match = idx.artifacts.find((a) => a.id === artifactId || a.slug === artifactId);
    if (match) {
      foundIndex = idx;
      foundEntry = match;
      break;
    }
  }

  if (!foundEntry || !foundIndex) {
    if (installed) {
      const local = await readInstalledCommunityManifest(
        root,
        installed.artifactId,
        installed.sha256,
      );
      if (local.ok) {
        const compat = evaluateCompatibility(
          local.manifest.compatibility,
          local.manifest.type === "component-preset"
            ? [local.manifest.renderer]
            : local.manifest.components.map((c) => c.renderer),
        );
        const status = resolveArtifactStatus({
          available: false,
          compatibility: compat,
          deprecated: local.manifest.deprecated,
          installed,
        });
        ctx.r.info(
          `${ctx.r.c.bold(local.manifest.name)} (${local.manifest.id}) v${local.manifest.version} · status: ${status}`,
        );
        ctx.r.info(`Note: ${INTEGRITY_NOTE}`);
        ctx.r.json({
          ok: true,
          status,
          manifest: local.manifest,
          lockfile: installed,
          integrityNote: INTEGRITY_NOTE,
        });
        return 0;
      }
    }
    ctx.r.error(`Artifact “${rawId}” not found in configured registries or local examples.`);
    return 1;
  }

  const renderers =
    foundEntry.type === "component-preset"
      ? foundEntry.renderer
        ? [foundEntry.renderer]
        : []
      : (foundEntry.renderers ?? []);
  const compat: CompatibilityReport = evaluateCompatibility(foundEntry.compatibility, renderers);
  const status = resolveArtifactStatus({
    available: true,
    compatibility: compat,
    deprecated: foundEntry.deprecated,
    installed,
    registryVersion: foundEntry.version,
  });

  const sampleManifest =
    foundIndex.id === SAMPLE_REGISTRY_INDEX.id ? resolveSampleArtifact(foundEntry.id) : undefined;
  const localManifest = installed
    ? await readInstalledCommunityManifest(root, installed.artifactId, installed.sha256)
    : null;
  const manifest = localManifest?.ok ? localManifest.manifest : sampleManifest;

  if (ctx.opts.json) {
    ctx.r.json({
      ok: true,
      registry: { id: foundIndex.id, name: foundIndex.name },
      status,
      compatibility: compat,
      entry: foundEntry,
      ...(manifest ? { manifest } : {}),
      ...(installed ? { installed } : {}),
      integrityNote: INTEGRITY_NOTE,
    });
    return 0;
  }

  ctx.r.info(
    `${ctx.r.c.bold(foundEntry.name)} (${foundEntry.id}) ${ctx.r.c.dim(`v${foundEntry.version} · ${foundEntry.type}`)}`,
  );
  ctx.r.info(foundEntry.description);
  ctx.r.info(
    `Status: ${status} · License: ${foundEntry.license} · Author: ${foundEntry.author.name}`,
  );
  ctx.r.info(`Registry: ${foundIndex.name}${foundEntry.sample ? " (local example)" : ""}`);
  ctx.r.info(`Trusted renderer(s): ${renderers.join(", ")}`);
  ctx.r.info(
    `Compatibility: ${compat.compatible ? "compatible" : `incompatible (${compat.reasons.join("; ")})`}`,
  );
  ctx.r.info(`SHA-256: ${foundEntry.sha256}`);
  ctx.r.info(ctx.r.c.dim(INTEGRITY_NOTE));
  if (manifest?.docs.usage) ctx.r.info(`Usage: ${manifest.docs.usage}`);
  return 0;
}

// ───────────────────────── Install / Update / Remove ─────────────────────────

async function resolveRemoteOrSampleArtifact(
  root: string,
  rawArg: string,
  opts: { refreshIndex?: boolean } = {},
): Promise<
  | {
      ok: true;
      manifest: CommunityArtifactManifest;
      rawText: string;
      sha256: string;
      registrySource: string;
      registryId: string;
    }
  | { ok: false; error: string }
> {
  const { registryHint, artifactId } = parseArtifactSpecifier(rawArg);
  const cfg = await readConfiguredRegistries(root);
  const client = new RegistryClient();

  const candidateRegistries =
    registryHint && registryHint !== "community"
      ? cfg.registries.filter((r) => r.name === registryHint && r.enabled)
      : cfg.registries.filter((r) => r.enabled);

  for (const r of candidateRegistries) {
    let cached = await readCachedIndex(root, r.name);
    if (!cached || opts.refreshIndex) {
      const idxRes = await client.fetchIndex(r.url, { refresh: true, allowStaleOnError: true });
      if (idxRes.ok) {
        cached = {
          url: r.url,
          fetchedAt: new Date(idxRes.fetchedAt).toISOString(),
          index: idxRes.data,
        };
        await writeCachedIndex(root, r.name, cached);
      }
    }
    if (!cached) continue;
    const entry = cached.index.artifacts.find((a) => a.id === artifactId || a.slug === artifactId);
    if (!entry) continue;

    const mRes = await client.fetchManifest(r.url, entry, {
      refresh: true,
      allowStaleOnError: false,
    });
    if (!mRes.ok) {
      return {
        ok: false,
        error: `Failed to retrieve manifest for “${entry.id}” from ${r.name}: ${mRes.error}`,
      };
    }
    const sha256 = sha256Hex(mRes.rawText);
    return {
      ok: true,
      manifest: mRes.data,
      rawText: mRes.rawText,
      sha256,
      registrySource: r.url,
      registryId: cached.index.id,
    };
  }

  if (!registryHint || registryHint === "community" || registryHint === "devblocks-examples") {
    const sample = resolveSampleArtifact(artifactId);
    if (sample) {
      const entry = getSampleIndexEntry(sample.id)!;
      const rawText = serializeManifestCanonical(sample);
      const validated = validateManifestJson(rawText, { expectedSha256: entry.sha256 });
      if (!validated.valid || !validated.manifest || !validated.sha256) {
        return { ok: false, error: `Sample manifest “${sample.id}” failed validation.` };
      }
      return {
        ok: true,
        manifest: validated.manifest,
        rawText,
        sha256: validated.sha256,
        registrySource: "local://devblocks-examples",
        registryId: SAMPLE_REGISTRY_INDEX.id,
      };
    }
  }

  return {
    ok: false,
    error: `Community artifact “${rawArg}” was not found in configured registries or local examples.`,
  };
}

export async function addCommunityArtifact(
  ctx: CliCtx,
  root: string,
  config: DevBlocksProjectConfig,
  rawArg: string,
): Promise<
  | {
      ok: true;
      added?: string;
      replaced?: string;
      skipped?: string;
      manifest: CommunityArtifactManifest;
    }
  | { ok: false }
> {
  const resolved = await resolveRemoteOrSampleArtifact(root, rawArg);
  if (!resolved.ok) {
    ctx.r.error(resolved.error);
    return { ok: false };
  }

  const { manifest, rawText, sha256, registrySource, registryId } = resolved;
  const renderers =
    manifest.type === "component-preset"
      ? [manifest.renderer]
      : manifest.components.map((c) => c.renderer);
  const compat = evaluateCompatibility(manifest.compatibility, renderers);
  if (!compat.compatible) {
    ctx.r.error(
      `Artifact “${manifest.id}” v${manifest.version} is incompatible: ${compat.reasons.join(" ")}`,
    );
    return { ok: false };
  }

  if (manifest.deprecated?.deprecated) {
    ctx.r.warn(`Artifact “${manifest.id}” is deprecated: ${manifest.deprecated.message}`);
  }

  const existingCfgIdx = config.components.findIndex((c) => c.id === manifest.id);
  if (existingCfgIdx >= 0 && !ctx.opts.overwrite) {
    ctx.r.warn(
      `${manifest.id} is already installed; skipped (pass --overwrite to reset its settings).`,
    );
    return { ok: true, skipped: manifest.id, manifest };
  }

  if (existingCfgIdx < 0 && config.components.length >= MAX_COMPONENTS) {
    ctx.r.error(`A project can hold at most ${MAX_COMPONENTS} components.`);
    return { ok: false };
  }

  const okConfirm = await confirmAction(
    ctx,
    `Install ${manifest.id} v${manifest.version} (${manifest.type}, renderer: ${renderers.join(", ")}, sha256: ${sha256.slice(0, 12)}…)?`,
    true,
  );
  if (!okConfirm) {
    ctx.r.info("Cancelled.");
    return { ok: false };
  }

  const lockfile = await readLockfile(root);
  const localManifestPath = `${COMMUNITY_DIR}/${manifest.id}.manifest.json`;
  const lockEntry: LockfileEntry = {
    registrySource,
    registryId,
    artifactId: manifest.id,
    version: manifest.version,
    type: manifest.type,
    sha256,
    installedAt: new Date().toISOString(),
    compatibility: manifest.compatibility,
    localManifestPath,
    integrityNote: INTEGRITY_NOTE,
  };

  const nextEntry: ComponentEntry = {
    id: manifest.id,
    enabled: true,
    theme: manifest.defaultTheme,
    props: {},
  };
  if (existingCfgIdx >= 0) config.components[existingCfgIdx] = nextEntry;
  else config.components.push(nextEntry);

  const lockIdx = lockfile.entries.findIndex((e) => e.artifactId === manifest.id);
  if (lockIdx >= 0) lockfile.entries[lockIdx] = lockEntry;
  else lockfile.entries.push(lockEntry);

  if (!ctx.opts.dryRun) {
    const manifestTarget = await resolveInside(root, localManifestPath, "community manifest");
    await writeText(manifestTarget, rawText, MAX_MANIFEST_BYTES, {
      root,
      allowedExtensions: [".manifest.json"],
      validate: (text) => {
        const checked = validateManifestJson(text, { expectedSha256: sha256 });
        if (!checked.valid || !checked.manifest) {
          throw new UnsafePathError(
            `Refusing to store invalid community manifest “${manifest.id}”.`,
          );
        }
      },
    });
    await writeLockfile(root, lockfile);
  }

  ctx.r.step(
    `${manifest.name} ${ctx.r.c.dim(`(${manifest.id} v${manifest.version} · ${manifest.type} · renderer: ${renderers.join(", ")})`)}`,
  );
  ctx.r.info(ctx.r.c.dim(`  sha256 ${sha256.slice(0, 16)}… — ${INTEGRITY_NOTE}`));

  return existingCfgIdx >= 0
    ? { ok: true, replaced: manifest.id, manifest }
    : { ok: true, added: manifest.id, manifest };
}

export async function updateCommunityArtifact(
  ctx: CliCtx,
  rawId?: string,
  opts: { refresh?: boolean; allowBreaking?: boolean } = {},
): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  const lockfile = await readLockfile(root);
  const configTargetPath = path.join(root, CONFIG_FILE);
  const configText = await readSmallText(configTargetPath);
  if (configText === null) {
    ctx.r.error(`No ${CONFIG_FILE} in ${root}. Run \`devblocks init\` first.`);
    return 1;
  }
  const parsedConfig = parseConfigText(configText);
  if (!parsedConfig.ok) {
    parsedConfig.errors.forEach((e) => ctx.r.error(e));
    return 1;
  }

  const targetId = rawId ? parseArtifactSpecifier(rawId).artifactId : undefined;
  const targets = targetId
    ? lockfile.entries.filter((e) => e.artifactId === targetId)
    : lockfile.entries;

  if (targetId && targets.length === 0) {
    ctx.r.error(`Community artifact “${targetId}” is not installed in ${LOCKFILE_FILE}.`);
    return 1;
  }
  if (targets.length === 0) {
    ctx.r.info("No community artifacts installed.");
    ctx.r.json({ ok: true, updated: [], checked: 0 });
    return 0;
  }

  const updated: { id: string; from: string; to: string }[] = [];
  const upToDate: string[] = [];
  const blocked: { id: string; reason: string }[] = [];

  for (const current of targets) {
    const resolved = await resolveRemoteOrSampleArtifact(root, current.artifactId, {
      refreshIndex: !!opts.refresh,
    });
    if (!resolved.ok) {
      blocked.push({ id: current.artifactId, reason: resolved.error });
      ctx.r.warn(`${current.artifactId}: ${resolved.error}`);
      continue;
    }

    const candidate = resolved.manifest;
    const renderers =
      candidate.type === "component-preset"
        ? [candidate.renderer]
        : candidate.components.map((c) => c.renderer);
    const compat = evaluateCompatibility(candidate.compatibility, renderers);
    if (!compat.compatible) {
      const reason = `Candidate v${candidate.version} is incompatible: ${compat.reasons.join(" ")}`;
      blocked.push({ id: current.artifactId, reason });
      ctx.r.error(`${current.artifactId}: ${reason}`);
      continue;
    }

    const cmp = compareSemver(candidate.version, current.version);
    if (cmp <= 0) {
      upToDate.push(current.artifactId);
      ctx.r.info(`${current.artifactId} is up to date (v${current.version}).`);
      continue;
    }

    if (isUpdateBreaking(current.version, candidate.version) && !opts.allowBreaking) {
      const reason = `Major version update v${current.version} -> v${candidate.version} may contain breaking changes. Pass --allow-breaking to apply.`;
      blocked.push({ id: current.artifactId, reason });
      ctx.r.warn(`${current.artifactId}: ${reason}`);
      continue;
    }

    const approved = await confirmAction(
      ctx,
      `Update ${current.artifactId} from v${current.version} to v${candidate.version}? (User props in ${CONFIG_FILE} will be preserved.)`,
      false,
    );
    if (!approved) {
      blocked.push({ id: current.artifactId, reason: "Update not approved by user." });
      ctx.r.info(`Skipped ${current.artifactId} (pass --yes to approve update).`);
      continue;
    }

    if (!ctx.opts.dryRun) {
      const manifestTarget = await resolveInside(
        root,
        current.localManifestPath,
        "community manifest",
      );
      await writeText(manifestTarget, resolved.rawText, MAX_MANIFEST_BYTES, {
        root,
        allowedExtensions: [".manifest.json"],
        validate: (text) => {
          const checked = validateManifestJson(text, { expectedSha256: resolved.sha256 });
          if (!checked.valid || !checked.manifest) {
            throw new UnsafePathError(
              `Refusing to store invalid community manifest “${current.artifactId}”.`,
            );
          }
        },
      });
      const lockIdx = lockfile.entries.findIndex((e) => e.artifactId === current.artifactId);
      if (lockIdx >= 0) {
        lockfile.entries[lockIdx] = {
          ...current,
          version: candidate.version,
          sha256: resolved.sha256,
          installedAt: new Date().toISOString(),
          compatibility: candidate.compatibility,
          registrySource: resolved.registrySource,
          registryId: resolved.registryId,
        };
      }
    }

    updated.push({ id: current.artifactId, from: current.version, to: candidate.version });
    ctx.r.success(
      `${ctx.opts.dryRun ? "Would update" : "Updated"} ${current.artifactId}: v${current.version} → v${candidate.version}`,
    );
  }

  if (!ctx.opts.dryRun && updated.length > 0) {
    await writeLockfile(root, lockfile);
    await writeText(configTargetPath, serializeConfig(parsedConfig.value), undefined, {
      root,
      allowedExtensions: [".json"],
    });
  }

  ctx.r.json({ ok: blocked.length === 0, dryRun: ctx.opts.dryRun, updated, upToDate, blocked });
  return blocked.length > 0 && updated.length === 0 ? 1 : 0;
}

export async function removeCommunityArtifactsFromLockfile(
  root: string,
  removedIds: string[],
  dryRun: boolean,
): Promise<void> {
  const lockfile = await readLockfile(root);
  const toRemove = lockfile.entries.filter((e) => removedIds.includes(e.artifactId));
  if (!toRemove.length || dryRun) return;

  for (const entry of toRemove) {
    await removeFileSafe(root, entry.localManifestPath, "community manifest");
  }
  const next: DevBlocksLockfile = {
    lockfileVersion: 1,
    entries: lockfile.entries.filter((e) => !removedIds.includes(e.artifactId)),
  };
  await writeLockfile(root, next);
}

// Re-export helpers used in tests/inspection
export { DEFAULT_COMPATIBILITY_ENV, SAMPLE_COMMUNITY_MANIFESTS };
