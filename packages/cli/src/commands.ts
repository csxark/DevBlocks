import { mkdir } from "node:fs/promises";
import path from "node:path";
import {
  assetFileNames,
  getTheme,
  renderMarkdown,
  resolveConfig,
  themes,
  validateValue,
  type DeveloperProfile,
} from "@devblocks/core";
import { hasFontLoader, renderToSvg, RenderError } from "@devblocks/renderer-svg";
import { registerNodeAssets } from "@devblocks/renderer-svg/node";
import {
  registry,
  resolveComponent,
  supportsTheme,
  toManifestJson as toManifest,
} from "@devblocks/registry";
import {
  CONFIG_FILE,
  DEFAULT_THEME,
  MAX_COMPONENTS,
  PROFILE_FILE,
  emptyProfile,
  newConfig,
  parseConfigText,
  parseProfileText,
  serializeConfig,
  serializeProfile,
  type DevBlocksProjectConfig,
} from "./config.ts";
import {
  exists,
  MAX_SVG_BYTES,
  readSmallText,
  resolveInside,
  toPosixRel,
  UnsafePathError,
  writeText,
} from "./fs-safe.ts";
import type { GlobalOptions, Io } from "./output.ts";
import { Reporter } from "./output.ts";
import {
  addCommunityArtifact,
  expandProjectComponentsOffline,
  inspectArtifact,
  isCommunitySpecifier,
  listCommunity,
  readLockfile,
  registryAdd,
  registryList,
  registryRemove,
  registryUpdate,
  registryValidateDir,
  removeCommunityArtifactsFromLockfile,
  searchCommunity,
  updateCommunityArtifact,
} from "./community.ts";
import { planReadmeSync } from "./readme.ts";
import {
  createGithubRestProvider,
  GITHUB_CACHE_TTL_MS,
  makeGithubSnapshot,
  githubSnapshotSchema,
  type GithubSnapshot,
} from "@devblocks/github";

export interface Ctx {
  io: Io;
  opts: GlobalOptions;
  r: Reporter;
}
export const makeCtx = (io: Io, opts: GlobalOptions): Ctx => ({
  io,
  opts,
  r: new Reporter(io, opts),
});

export const MANIFEST_FILE = ".devblocks-manifest.json";
const themeIds = () => themes.map((t) => t.id);
const slugs = () => registry.map((c) => c.meta.slug);

function suggest(input: string): string {
  const close = slugs().filter((s) => s.includes(input) || input.includes(s.split("-")[0]!));
  return close.length
    ? ` Did you mean ${close.map((s) => `“${s}”`).join(", ")}?`
    : " Run `devblocks list` to see the available components.";
}

async function confirm(ctx: Ctx, question: string, fallback: boolean): Promise<boolean> {
  if (ctx.opts.yes) return true;
  if (!ctx.io.interactive || !ctx.io.prompt) return fallback;
  return ctx.io.prompt.confirm(question, fallback);
}

// ───────────────────────── project loading ─────────────────────────

export interface Project {
  root: string;
  config: DevBlocksProjectConfig;
  configPath: string;
  profile: DeveloperProfile;
  profilePath: string;
}
type Loaded = { ok: true; project: Project } | { ok: false; errors: string[] };

export async function loadConfig(
  root: string,
): Promise<
  { ok: true; config: DevBlocksProjectConfig; configPath: string } | { ok: false; errors: string[] }
> {
  const configPath = path.join(root, CONFIG_FILE);
  let text: string | null;
  try {
    text = await readSmallText(configPath);
  } catch (e) {
    return { ok: false, errors: [(e as Error).message] };
  }
  if (text === null)
    return {
      ok: false,
      errors: [
        `No ${CONFIG_FILE} in ${root}. Run \`devblocks init\` first, or pass --cwd <folder>.`,
      ],
    };
  const parsed = parseConfigText(text);
  return parsed.ok
    ? { ok: true, config: parsed.value, configPath }
    : { ok: false, errors: parsed.errors.map((e) => `${CONFIG_FILE} → ${e}`) };
}

export async function loadProject(root: string): Promise<Loaded> {
  const c = await loadConfig(root);
  if (!c.ok) return c;
  let profilePath: string;
  try {
    profilePath = await resolveInside(root, c.config.profile, "profile");
  } catch (e) {
    return { ok: false, errors: [`${CONFIG_FILE} → ${(e as Error).message}`] };
  }
  let text: string | null;
  try {
    text = await readSmallText(profilePath);
  } catch (e) {
    return { ok: false, errors: [(e as Error).message] };
  }
  if (text === null)
    return {
      ok: false,
      errors: [
        `Profile file ${c.config.profile} is missing. Run \`devblocks init\` or fix “profile” in ${CONFIG_FILE}.`,
      ],
    };
  const p = parseProfileText(text);
  if (!p.ok) return { ok: false, errors: p.errors.map((e) => `${c.config.profile} → ${e}`) };
  return {
    ok: true,
    project: { root, config: c.config, configPath: c.configPath, profile: p.value, profilePath },
  };
}

// ───────────────────────── validation ─────────────────────────

export interface Issue {
  severity: "error" | "warning";
  where: string;
  message: string;
}

export async function validateProject(p: Project): Promise<Issue[]> {
  const issues: Issue[] = [];
  const add = (severity: Issue["severity"], where: string, message: string) =>
    issues.push({ severity, where, message });
  const { config, profile, root } = p;
  if (!themeIds().includes(config.theme))
    add("error", "theme", `Unknown theme “${config.theme}”. Available: ${themeIds().join(", ")}.`);
  for (const [key, label] of [
    ["output.directory", config.output.directory],
    ["output.readme", config.output.readme],
  ] as const) {
    try {
      await resolveInside(root, label, key);
    } catch (e) {
      add("error", key, (e as Error).message);
    }
  }
  if (!/\.md$/i.test(config.output.readme))
    add("warning", "output.readme", `“${config.output.readme}” is not a .md file.`);
  if (!config.components.length)
    add("warning", "components", "No components configured. Run `devblocks add <component>`.");
  if (!config.components.some((c) => c.enabled) && config.components.length)
    add("warning", "components", "Every component is disabled, so build will produce no files.");
  const seen = new Set<string>();
  for (const [i, entry] of config.components.entries()) {
    const where = `components[${i}] (${entry.id})`;
    const comp = resolveComponent(entry.id);
    if (comp) {
      if (entry.id !== comp.meta.slug)
        add("warning", where, `Use the slug “${comp.meta.slug}” instead of “${entry.id}”.`);
      if (seen.has(comp.meta.slug))
        add(
          "warning",
          where,
          `“${comp.meta.slug}” appears more than once; its files will be numbered (-2, -3).`,
        );
      seen.add(comp.meta.slug);
      const themeId = entry.theme ?? config.theme;
      if (entry.theme !== undefined && !themeIds().includes(entry.theme))
        add("error", `${where}.theme`, `Unknown theme “${entry.theme}”.`);
      else if (!supportsTheme(comp, themeId))
        add(
          "warning",
          `${where}.theme`,
          `${comp.meta.name} does not list support for “${themeId}”.`,
        );
      if (!comp.meta.targets.includes("svg"))
        add("error", where, `${comp.meta.name} has no SVG output.`);
      const keys = new Set(comp.properties.map((x) => x.key));
      for (const k of Object.keys(entry.props))
        if (!keys.has(k))
          add(
            "warning",
            `${where}.props.${k}`,
            `${comp.meta.name} has no property “${k}”; it will be ignored. Known: ${[...keys].join(", ")}.`,
          );
      if (!entry.enabled) continue;
      const resolved = resolveConfig(comp, entry.props, profile);
      for (const prop of comp.properties) {
        const issue = validateValue(prop, resolved[prop.key]);
        if (!issue) continue;
        const fromProfile = prop.bind && entry.props[prop.key] === undefined;
        const hint = fromProfile
          ? ` Set it in ${config.profile} (${prop.bind!.label}) or in props.${prop.key}.`
          : "";
        add(issue.severity, `${where}.props.${prop.key}`, issue.message + hint);
      }
      continue;
    }

    if (!isCommunitySpecifier(entry.id)) {
      add("error", where, `Unknown component “${entry.id}”.${suggest(entry.id)}`);
      continue;
    }

    if (seen.has(entry.id))
      add(
        "warning",
        where,
        `“${entry.id}” appears more than once; its files will be numbered (-2, -3).`,
      );
    seen.add(entry.id);

    const expanded = await expandProjectComponentsOffline(
      root,
      { ...config, components: [entry] },
      resolveComponent,
    );
    for (const iss of expanded.issues) add(iss.severity, where, iss.message);
    if (entry.theme !== undefined && !themeIds().includes(entry.theme)) {
      add("error", `${where}.theme`, `Unknown theme “${entry.theme}”.`);
    }
    if (expanded.units.length > 0) {
      const unionKeys = new Set(
        expanded.units.flatMap((u) => u.component.properties.map((x) => x.key)),
      );
      for (const k of Object.keys(entry.props)) {
        if (!unionKeys.has(k)) {
          add(
            "warning",
            `${where}.props.${k}`,
            `${entry.id} has no property “${k}”; it will be ignored.`,
          );
        }
      }
    }
    if (!entry.enabled) continue;
    for (const unit of expanded.units) {
      if (!themeIds().includes(unit.themeId))
        add("error", `${where}.theme`, `Unknown theme “${unit.themeId}”.`);
      const resolved = resolveConfig(unit.component, unit.props, profile);
      for (const prop of unit.component.properties) {
        const issue = validateValue(prop, resolved[prop.key]);
        if (!issue) continue;
        const fromProfile = prop.bind && unit.props[prop.key] === undefined;
        const hint = fromProfile
          ? ` Set it in ${config.profile} (${prop.bind!.label}) or in props.${prop.key}.`
          : "";
        add(issue.severity, `${where}.props.${prop.key}`, issue.message + hint);
      }
    }
  }
  if (!profile.displayName.trim())
    add(
      "warning",
      "profile.displayName",
      `Your display name is empty. Add it to ${config.profile}.`,
    );
  if (!profile.username.trim())
    add(
      "warning",
      "profile.username",
      `Your GitHub username is empty. Add it to ${config.profile}.`,
    );
  return issues;
}

function printIssues(ctx: Ctx, issues: Issue[]) {
  for (const i of issues)
    (i.severity === "error" ? ctx.r.error.bind(ctx.r) : ctx.r.warn.bind(ctx.r))(
      `${i.where}: ${i.message}`,
    );
}

// ───────────────────────── init ─────────────────────────

export interface InitOptions {
  defaults: boolean;
  theme?: string;
  components?: string[];
  name?: string;
  username?: string;
  heading?: string;
}

export async function init(ctx: Ctx, o: InitOptions): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  const configPath = path.join(root, CONFIG_FILE);
  if ((await exists(configPath)) && !ctx.opts.overwrite) {
    ctx.r.error(
      `${CONFIG_FILE} already exists. Use \`devblocks add\` to change it, or pass --overwrite to start again.`,
    );
    return 1;
  }
  const ask = !o.defaults && !ctx.opts.yes && ctx.io.interactive && !!ctx.io.prompt;
  if (!o.defaults && !ctx.opts.yes && !ask)
    ctx.r.info("Not running in a terminal, so using defaults (pass --defaults to silence this).");
  if (
    !(await exists(path.join(root, "package.json"))) &&
    !(await exists(path.join(root, ".git"))) &&
    !(await exists(path.join(root, "README.md")))
  ) {
    ctx.r.warn(
      "This folder has no package.json, .git or README.md. DevBlocks will still set up here.",
    );
  }

  let name = o.name ?? "",
    username = o.username ?? "",
    theme = o.theme ?? DEFAULT_THEME;
  let components = o.components ?? ["profile-hero"];
  if (ask) {
    const q = ctx.io.prompt!;
    name = (await q.text("Your display name", name)).trim();
    username = (await q.text("Your GitHub username", username)).trim().replace(/^@/, "");
    ctx.r.info(`Themes: ${themeIds().join(", ")}`);
    theme = (await q.text("Theme", theme)).trim();
    ctx.r.info(`Components: ${slugs().join(", ")}`);
    components = (await q.text("Starter components (comma-separated)", components.join(",")))
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (!themeIds().includes(theme)) {
    ctx.r.error(`Unknown theme “${theme}”. Available: ${themeIds().join(", ")}.`);
    return 1;
  }
  const unknown = components.filter((c) => !resolveComponent(c));
  if (unknown.length) {
    ctx.r.error(
      `Unknown component${unknown.length > 1 ? "s" : ""}: ${unknown.join(", ")}.${suggest(unknown[0]!)}`,
    );
    return 1;
  }
  components = [...new Set(components.map((c) => resolveComponent(c)!.meta.slug))];

  const config = newConfig(theme, components, o.heading ?? "");
  const profilePath = path.join(root, PROFILE_FILE);
  const outDir = await resolveInside(root, config.output.directory, "output.directory");
  const keepProfile = (await exists(profilePath)) && !ctx.opts.overwrite;
  const profile: DeveloperProfile = {
    ...emptyProfile,
    displayName: name,
    username,
    githubUrl: username ? `https://github.com/${encodeURIComponent(username)}` : "",
  };

  const written = [
    CONFIG_FILE,
    ...(keepProfile ? [] : [PROFILE_FILE]),
    `${toPosixRel(root, outDir)}/`,
  ];
  if (!ctx.opts.dryRun) {
    await writeText(configPath, serializeConfig(config), undefined, {
      root,
      allowedExtensions: [".json"],
    });
    if (!keepProfile) {
      await writeText(profilePath, serializeProfile(profile), undefined, {
        root,
        allowedExtensions: [".json"],
      });
    }
    await mkdir(outDir, { recursive: true });
  }
  if (keepProfile) ctx.r.warn(`Kept your existing ${PROFILE_FILE}.`);
  ctx.r.success(`${ctx.opts.dryRun ? "Would create" : "Created"} DevBlocks project in ${root}`);
  ctx.r.info(
    [
      ".",
      `├── ${CONFIG_FILE}`,
      `├── ${PROFILE_FILE}${keepProfile ? " (kept)" : ""}`,
      `└── ${toPosixRel(root, outDir)}/`,
    ].join("\n"),
  );
  ctx.r.info(
    `\nNext: fill in ${PROFILE_FILE}, then run \`devblocks build\` and \`devblocks sync\`.`,
  );
  ctx.r.json({ ok: true, dryRun: ctx.opts.dryRun, written, config });
  return 0;
}

// ───────────────────────── add / remove ─────────────────────────

export async function add(ctx: Ctx, ids: string[]): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  const loaded = await loadConfig(root);
  if (!loaded.ok) {
    loaded.errors.forEach((e) => ctx.r.error(e));
    return 1;
  }
  const config = loaded.config;
  const added: string[] = [],
    skipped: string[] = [],
    replaced: string[] = [];
  let hasBuiltInChange = false;
  for (const id of ids) {
    const comp = resolveComponent(id);
    if (!comp && isCommunitySpecifier(id)) {
      const res = await addCommunityArtifact(ctx, root, config, id);
      if (!res.ok) return 1;
      if (res.added) added.push(res.added);
      if (res.replaced) replaced.push(res.replaced);
      if (res.skipped) skipped.push(res.skipped);
      continue;
    }
    if (!comp) {
      ctx.r.error(`Unknown component “${id}”.${suggest(id)}`);
      return 1;
    }
    const slug = comp.meta.slug;
    const idx = config.components.findIndex((c) => c.id === slug);
    if (idx >= 0 && !ctx.opts.overwrite) {
      skipped.push(slug);
      ctx.r.warn(`${slug} is already installed; skipped (pass --overwrite to reset its settings).`);
      continue;
    }
    if (idx >= 0) {
      config.components[idx] = { id: slug, enabled: true, props: {} };
      replaced.push(slug);
      hasBuiltInChange = true;
    } else if (!added.includes(slug)) {
      config.components.push({ id: slug, enabled: true, props: {} });
      added.push(slug);
      hasBuiltInChange = true;
    }
    ctx.r.step(
      `${comp.meta.name} ${ctx.r.c.dim(`v${comp.meta.version}`)} — outputs: ${comp.meta.targets.join(", ")}; dependencies: ${comp.meta.dependencies.join(", ") || "none"}`,
    );
  }
  if (config.components.length > MAX_COMPONENTS) {
    ctx.r.error(`A project can hold at most ${MAX_COMPONENTS} components.`);
    return 1;
  }
  const changed = added.length + replaced.length > 0;
  if (
    hasBuiltInChange &&
    !(await confirm(ctx, `Add ${[...added, ...replaced].join(", ")} to ${CONFIG_FILE}?`, true))
  ) {
    ctx.r.info("Cancelled.");
    return 1;
  }
  if (changed && !ctx.opts.dryRun) {
    await writeText(loaded.configPath, serializeConfig(config), undefined, {
      root,
      allowedExtensions: [".json"],
    });
  }
  if (added.length) ctx.r.success(`${ctx.opts.dryRun ? "Would add" : "Added"} ${added.join(", ")}`);
  if (replaced.length)
    ctx.r.success(`${ctx.opts.dryRun ? "Would reset" : "Reset"} ${replaced.join(", ")}`);
  ctx.r.json({
    ok: true,
    dryRun: ctx.opts.dryRun,
    added,
    replaced,
    skipped,
    components: config.components.map((c) => c.id),
  });
  return 0;
}

export async function remove(ctx: Ctx, ids: string[]): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  const loaded = await loadConfig(root);
  if (!loaded.ok) {
    loaded.errors.forEach((e) => ctx.r.error(e));
    return 1;
  }
  const config = loaded.config;
  const targets = ids.map((id) => {
    const builtIn = resolveComponent(id)?.meta.slug;
    if (builtIn) return builtIn;
    const colon = id.indexOf(":");
    return colon > 0 ? id.slice(colon + 1) : id;
  });
  const missing = targets.filter((t) => !config.components.some((c) => c.id === t));
  for (const m of missing) ctx.r.warn(`${m} is not installed.`);
  const removed = targets.filter((t) => !missing.includes(t));
  if (!removed.length) {
    ctx.r.json({ ok: true, removed: [] });
    return missing.length ? 1 : 0;
  }
  if (!(await confirm(ctx, `Remove ${removed.join(", ")} from ${CONFIG_FILE}?`, true))) {
    ctx.r.info("Cancelled.");
    return 1;
  }
  config.components = config.components.filter((c) => !removed.includes(c.id));
  if (!ctx.opts.dryRun) {
    await writeText(loaded.configPath, serializeConfig(config), undefined, {
      root,
      allowedExtensions: [".json"],
    });
  }
  await removeCommunityArtifactsFromLockfile(root, removed, ctx.opts.dryRun);
  ctx.r.success(
    `${ctx.opts.dryRun ? "Would remove" : "Removed"} ${removed.join(", ")}. Generated SVGs are left in place.`,
  );
  ctx.r.json({
    ok: true,
    dryRun: ctx.opts.dryRun,
    removed,
    components: config.components.map((c) => c.id),
  });
  return 0;
}

// ───────────────────────── list ─────────────────────────

export async function list(
  ctx: Ctx,
  o: { installed: boolean; community?: boolean },
): Promise<number> {
  if (o.community) return listCommunity(ctx);
  let rows = registry.map(toManifest);
  let installed:
    | {
        id: string;
        enabled: boolean;
        theme?: string | undefined;
        type?: string | undefined;
        version?: string | undefined;
      }[]
    | null = null;
  if (o.installed) {
    const root = path.resolve(ctx.opts.cwd);
    const loaded = await loadConfig(root);
    if (!loaded.ok) {
      loaded.errors.forEach((e) => ctx.r.error(e));
      return 1;
    }
    const lockfile = await readLockfile(root);
    const lockMap = new Map(lockfile.entries.map((e) => [e.artifactId, e]));
    installed = loaded.config.components.map((c) => {
      const locked = lockMap.get(c.id);
      return {
        id: c.id,
        enabled: c.enabled,
        theme: c.theme ?? loaded.config.theme,
        ...(locked ? { type: locked.type, version: locked.version } : {}),
      };
    });
    rows = installed.flatMap((i) => {
      const c = resolveComponent(i.id);
      if (c) return [toManifest(c)];
      const locked = lockMap.get(i.id);
      if (locked) {
        return [
          {
            id: locked.artifactId,
            slug: locked.artifactId,
            name: locked.artifactId,
            description: `Installed community ${locked.type} from ${locked.registryId}`,
            category: "Community",
            version: locked.version,
            tags: [],
            targets: ["github", "svg", "react"],
            themes: themes.map((t) => t.id),
            dependencies: [],
            license: "See lockfile",
            author: locked.registryId,
            defaults: {},
            properties: [],
            preview: { width: 520, alt: locked.artifactId },
            summary: { title: locked.artifactId },
            docs: { usage: "", notes: [] },
          },
        ];
      }
      return [];
    });
  }
  if (ctx.opts.json) {
    ctx.r.json(
      o.installed
        ? { installed }
        : { components: rows.map(({ defaults: _d, properties: _p, docs: _x, ...m }) => m) },
    );
    return 0;
  }
  if (!rows.length) {
    ctx.r.info(
      o.installed ? "No components installed. Run `devblocks add <component>`." : "No components.",
    );
    return 0;
  }
  const w = Math.max(...rows.map((r) => r.slug.length));
  for (const [i, m] of rows.entries()) {
    const state = installed
      ? (installed[i]?.enabled ? ctx.r.c.green(" enabled") : ctx.r.c.yellow(" disabled")) +
        ctx.r.c.dim(` · ${installed[i]?.theme}`)
      : "";
    ctx.r.info(
      `${ctx.r.c.bold(m.slug.padEnd(w))}  ${m.name} ${ctx.r.c.dim(`v${m.version} · ${m.category}`)}${state}`,
    );
    ctx.r.info(`${" ".repeat(w)}  ${m.description}`);
    ctx.r.info(
      `${" ".repeat(w)}  ${ctx.r.c.dim(`outputs: ${m.targets.join(", ")} · themes: ${m.themes.length === themes.length ? `all ${themes.length}` : m.themes.join(", ")}`)}`,
    );
  }
  return 0;
}

// ───────────────────────── validate ─────────────────────────

export async function validate(ctx: Ctx): Promise<number> {
  const loaded = await loadProject(path.resolve(ctx.opts.cwd));
  if (!loaded.ok) {
    loaded.errors.forEach((e) => ctx.r.error(e));
    ctx.r.json({
      ok: false,
      issues: loaded.errors.map((message) => ({ severity: "error", where: "config", message })),
    });
    return 1;
  }
  const issues = await validateProject(loaded.project);
  const errors = issues.filter((i) => i.severity === "error").length;
  printIssues(ctx, issues);
  if (!errors)
    ctx.r.success(
      `Configuration is valid${issues.length ? ` with ${issues.length} warning${issues.length > 1 ? "s" : ""}` : ""}.`,
    );
  else ctx.r.error(`${errors} error${errors > 1 ? "s" : ""} found.`);
  ctx.r.json({ ok: errors === 0, issues });
  return errors ? 1 : 0;
}

// ───────────────────────── build ─────────────────────────

export interface BuildItem {
  id: string;
  file: string;
  theme: string;
  status: "written" | "unchanged" | "skipped" | "failed";
  message?: string;
  bytes?: number;
}

export function resolveGithubSnapshotProfile(
  profile: DeveloperProfile,
  snapshot: GithubSnapshot,
  now = Date.now(),
): DeveloperProfile {
  const age = now - Date.parse(snapshot.fetchedAt);
  const status =
    snapshot.status === "stale" || age < 0 || age >= GITHUB_CACHE_TTL_MS ? "stale" : "fresh";
  const next = { ...profile };
  if (snapshot.contributionCalendar) {
    const calendarAge = now - Date.parse(snapshot.contributionCalendar.fetchedAt);
    next.githubContributionCalendar = {
      ...snapshot.contributionCalendar,
      status:
        snapshot.contributionCalendar.status === "stale" ||
        calendarAge < 0 ||
        calendarAge >= 6 * 60 * 60_000
          ? "stale"
          : "fresh",
    };
  }
  const sources = { ...profile.githubFieldSources };
  const importField = <K extends "displayName" | "bio" | "githubUrl" | "blogUrl" | "avatarUrl">(
    field: K,
    value: string | undefined,
  ) => {
    if (!value || (profile[field] && profile.githubFieldSources?.[field]?.source !== "github"))
      return;
    next[field] = value;
    sources[field] = { source: "github", fetchedAt: snapshot.fetchedAt, status };
  };
  importField("displayName", snapshot.profile.displayName);
  importField("bio", snapshot.profile.bio);
  importField("githubUrl", snapshot.profile.profileUrl);
  importField("blogUrl", snapshot.profile.blogUrl);
  importField("avatarUrl", snapshot.profile.avatarUrl);
  if (Object.keys(sources).length) next.githubFieldSources = sources;
  next.githubStats = {
    source: "github",
    fetchedAt: snapshot.fetchedAt,
    status,
    ...(snapshot.profile.publicRepositories !== undefined
      ? { publicRepositories: snapshot.profile.publicRepositories }
      : {}),
    ...(snapshot.profile.followers !== undefined ? { followers: snapshot.profile.followers } : {}),
    ...(snapshot.profile.following !== undefined ? { following: snapshot.profile.following } : {}),
    ...(snapshot.profile.publicGists !== undefined
      ? { publicGists: snapshot.profile.publicGists }
      : {}),
  };
  const existingUrls = new Set(profile.projects.map((project) => project.url));
  const availableSlots = Math.max(0, 100 - profile.projects.length);
  const importedProjects: DeveloperProfile["projects"] = snapshot.repositories
    .filter((repository) => !existingUrls.has(repository.url))
    .slice(0, availableSlots)
    .map((repository) => ({
      name: repository.name,
      description: repository.description ?? "",
      url: repository.url,
      tags: [repository.language, ...repository.topics].filter((tag): tag is string => !!tag),
      ...(repository.stars !== undefined ? { stars: repository.stars } : {}),
      ...(repository.forks !== undefined ? { forks: repository.forks } : {}),
      ...(repository.language ? { language: repository.language } : {}),
      ...(repository.updatedAt ? { updatedAt: repository.updatedAt } : {}),
      source: "github" as const,
      fetchedAt: snapshot.fetchedAt,
      dataFreshness: status,
    }));
  if (importedProjects.length) next.projects = [...profile.projects, ...importedProjects];
  return next;
}

async function loadGithubSnapshot(root: string): Promise<GithubSnapshot | undefined> {
  const target = await resolveInside(root, GITHUB_SNAPSHOT_FILE, "GitHub snapshot");
  const text = await readSmallText(target, 2_000_000);
  if (text === null) return undefined;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(
      "Stored GitHub snapshot is malformed; run `devblocks profile fetch --refresh`.",
    );
  }
  const parsed = githubSnapshotSchema.safeParse(raw);
  if (!parsed.success)
    throw new Error("Stored GitHub snapshot is invalid; run `devblocks profile fetch --refresh`.");
  return parsed.data;
}

/** Same inputs as the web export: slug, override props, profile, theme → shared renderToSvg. */
export async function build(ctx: Ctx): Promise<number> {
  const started = Date.now();
  const root = path.resolve(ctx.opts.cwd);
  const loaded = await loadProject(root);
  if (!loaded.ok) {
    loaded.errors.forEach((e) => ctx.r.error(e));
    ctx.r.json({ ok: false, errors: loaded.errors });
    return 1;
  }
  const snapshot = await loadGithubSnapshot(root);
  const p = {
    ...loaded.project,
    profile: snapshot
      ? resolveGithubSnapshotProfile(loaded.project.profile, snapshot)
      : loaded.project.profile,
  };
  const issues = await validateProject(p);
  const blocking = issues.filter((i) => i.severity === "error" && !i.where.includes(".props."));
  printIssues(
    ctx,
    issues.filter((i) => ctx.opts.verbose || i.severity === "error"),
  );
  if (blocking.length) {
    ctx.r.error("Fix the errors above, then build again. Run `devblocks validate` for details.");
    ctx.r.json({ ok: false, issues });
    return 1;
  }

  if (!hasFontLoader()) registerNodeAssets();
  const outDir = await resolveInside(root, p.config.output.directory, "output.directory");
  const manifestPath = path.join(outDir, MANIFEST_FILE);
  let managed = new Set<string>();
  try {
    const t = await readSmallText(manifestPath);
    if (t) managed = new Set((JSON.parse(t) as { files?: string[] }).files ?? []);
  } catch {
    /* treat as empty */
  }

  const enabled = p.config.components.filter((c) => c.enabled);
  const skipped = p.config.components.filter((c) => !c.enabled).map((c) => c.id);
  const expanded = await expandProjectComponentsOffline(
    root,
    { ...p.config, components: enabled },
    resolveComponent,
  );
  const units = expanded.units;
  const files = assetFileNames(units.map((u) => u.fileSlug));
  const items: BuildItem[] = skipped.map((id) => ({
    id,
    file: "",
    theme: "",
    status: "skipped" as const,
    message: "disabled",
  }));
  for (const [i, unit] of units.entries()) {
    const comp = unit.component;
    const file = files[i]!;
    const themeId = unit.themeId;
    ctx.r.step(
      `[${i + 1}/${units.length}] ${unit.entryId}${unit.artifactType === "composition" ? ` → ${comp.meta.slug}` : ""} ${ctx.r.c.dim(`(${themeId})`)}`,
    );
    try {
      const res = await renderToSvg(comp.meta.slug, unit.props, p.profile, getTheme(themeId));
      for (const issue of res.validation.issues) ctx.r.warn(`${comp.meta.slug}: ${issue.message}`);
      const bytes = Buffer.byteLength(res.svg);
      if (bytes > MAX_SVG_BYTES)
        throw new Error(`SVG is ${bytes} bytes, above the ${MAX_SVG_BYTES} byte limit.`);
      const target = await resolveInside(
        root,
        `${p.config.output.directory}/${file}`,
        "output file",
      );
      const prev = await readSmallText(target, MAX_SVG_BYTES).catch(() => null);
      if (prev === res.svg) {
        items.push({ id: unit.fileSlug, file, theme: themeId, status: "unchanged", bytes });
        managed.add(file);
        continue;
      }
      if (prev !== null && !managed.has(file) && !ctx.opts.overwrite) {
        items.push({
          id: unit.fileSlug,
          file,
          theme: themeId,
          status: "failed",
          message: `${file} exists and was not made by DevBlocks; pass --overwrite to replace it.`,
        });
        continue;
      }
      if (!ctx.opts.dryRun) {
        await writeText(target, res.svg, MAX_SVG_BYTES, {
          root,
          allowedExtensions: [".svg"],
        });
      }
      managed.add(file);
      items.push({ id: unit.fileSlug, file, theme: themeId, status: "written", bytes });
      ctx.r.debug(`  ${res.width}×${res.height} · hash ${res.metadata.hash.slice(0, 12)}`);
    } catch (e) {
      const message =
        e instanceof RenderError || e instanceof UnsafePathError || e instanceof Error
          ? e.message
          : String(e);
      items.push({ id: unit.fileSlug, file, theme: themeId, status: "failed", message });
    }
  }
  if (!ctx.opts.dryRun && items.some((i) => i.status === "written" || i.status === "unchanged")) {
    await writeText(
      manifestPath,
      JSON.stringify({ generator: "devblocks", files: [...managed].sort() }, null, 2) + "\n",
      undefined,
      { root, allowedExtensions: [".json"] },
    );
  }

  const failed = items.filter((i) => i.status === "failed");
  const ms = Date.now() - started;
  const rel = toPosixRel(root, outDir);
  for (const i of items) {
    if (i.status === "written")
      ctx.r.success(
        `${ctx.opts.dryRun ? "would write" : "wrote"} ${rel}/${i.file} ${ctx.r.c.dim(`${(i.bytes! / 1024).toFixed(1)} KB`)}`,
      );
    else if (i.status === "unchanged") ctx.r.info(`  ${ctx.r.c.dim(`unchanged ${rel}/${i.file}`)}`);
    else if (i.status === "skipped") ctx.r.info(`  ${ctx.r.c.dim(`skipped ${i.id} (disabled)`)}`);
    else ctx.r.error(`${i.id}: ${i.message}`);
  }
  const svgs = items.filter((i) => i.status === "written" || i.status === "unchanged").length;
  const warnings = issues.filter((i) => i.severity === "warning").length;
  ctx.r.info(
    `\n${units.length} processed · ${svgs} SVG${svgs === 1 ? "" : "s"} · ${items.filter((i) => i.status === "written").length} written · ${skipped.length} skipped · ${warnings} warnings · ${failed.length} errors · ${ms} ms`,
  );
  ctx.r.json({
    ok: failed.length === 0,
    dryRun: ctx.opts.dryRun,
    outputDirectory: rel,
    items,
    durationMs: ms,
    issues,
  });
  return failed.length ? 1 : 0;
}

// ───────────────────────── sync ─────────────────────────

export async function sync(ctx: Ctx, o: { check: boolean; heading?: string }): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  const loaded = await loadProject(root);
  if (!loaded.ok) {
    loaded.errors.forEach((e) => ctx.r.error(e));
    return 1;
  }
  const snapshot = await loadGithubSnapshot(root);
  const p = {
    ...loaded.project,
    profile: snapshot
      ? resolveGithubSnapshotProfile(loaded.project.profile, snapshot)
      : loaded.project.profile,
  };
  let readmePath: string, outDir: string;
  try {
    readmePath = await resolveInside(root, p.config.output.readme, "output.readme");
    outDir = await resolveInside(root, p.config.output.directory, "output.directory");
  } catch (e) {
    ctx.r.error((e as Error).message);
    return 1;
  }

  const enabled = p.config.components.filter((c) => c.enabled);
  const expanded = await expandProjectComponentsOffline(
    root,
    { ...p.config, components: enabled },
    resolveComponent,
  );
  const units = expanded.units;
  const files = assetFileNames(units.map((u) => u.fileSlug));
  const relDir = path.relative(path.dirname(readmePath), outDir).split(path.sep).join("/") || ".";
  const lines: string[] = [];
  for (const [i, unit] of units.entries()) {
    const comp = unit.component;
    const theme = getTheme(unit.themeId);
    if (!(await exists(path.join(outDir, files[i]!))))
      ctx.r.warn(`${relDir}/${files[i]} does not exist yet. Run \`devblocks build\`.`);
    lines.push(
      renderMarkdown(
        comp,
        resolveConfig(comp, unit.props, p.profile),
        theme,
        `./${relDir}/${files[i]}`.replace(/^\.\/\.\//, "./"),
      ),
      "",
    );
  }
  let existing: string | null;
  try {
    existing = await readSmallText(readmePath);
  } catch (e) {
    ctx.r.error((e as Error).message);
    return 1;
  }
  const plan = planReadmeSync(
    existing,
    lines.join("\n") || "<!-- No components enabled. -->",
    o.heading ?? p.config.output.heading,
  );
  if (!plan.ok) {
    ctx.r.error(plan.error);
    return 1;
  }
  const rel = toPosixRel(root, readmePath);
  if (o.check) {
    if (plan.changed) {
      ctx.r.error(`${rel} is out of date. Run \`devblocks sync\`.`);
      ctx.r.json({ ok: false, upToDate: false });
      return 1;
    }
    ctx.r.success(`${rel} is up to date.`);
    ctx.r.json({ ok: true, upToDate: true });
    return 0;
  }
  if (!plan.changed) {
    ctx.r.success(`${rel} is already up to date.`);
    ctx.r.json({ ok: true, changed: false });
    return 0;
  }
  if (ctx.opts.dryRun) {
    ctx.r.info(
      `Would ${plan.inserted ? "add a DevBlocks section to" : "update the DevBlocks section in"} ${rel}:\n`,
    );
    ctx.r.info(plan.content);
    ctx.r.json({ ok: true, dryRun: true, changed: true, content: plan.content });
    return 0;
  }
  if (existing !== null && existing.trim() !== "") {
    if (!ctx.opts.yes && !(ctx.io.interactive && ctx.io.prompt)) {
      ctx.r.error(
        `${rel} already exists. Re-run with --yes to update it (only the DevBlocks section changes), or --dry-run to preview.`,
      );
      return 1;
    }
    if (
      !(await confirm(
        ctx,
        `${plan.inserted ? "Add a DevBlocks section to" : "Update the DevBlocks section in"} ${rel}?`,
        false,
      ))
    ) {
      ctx.r.info("Cancelled.");
      return 1;
    }
  }
  await writeText(readmePath, plan.content, undefined, { root });
  ctx.r.success(
    `${plan.inserted ? "Added a DevBlocks section to" : "Updated the DevBlocks section in"} ${rel}.`,
  );
  ctx.r.json({ ok: true, changed: true });
  return 0;
}

const GITHUB_SNAPSHOT_FILE = ".devblocks/data/github-profile.json";

/** Explicit network operation. Ordinary init/build/validate/sync paths never call GitHub. */
export async function fetchGithubProfile(
  ctx: Ctx,
  o: { username?: string; limit: number; refresh: boolean },
): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  const loaded = await loadProject(root);
  if (!loaded.ok) {
    loaded.errors.forEach((e) => ctx.r.error(e));
    return 1;
  }
  const username = (o.username ?? loaded.project.profile.username).replace(/^@/, "").trim();
  if (!username) {
    ctx.r.error("Provide --username or set a GitHub username in the project profile.");
    return 1;
  }
  if (!Number.isInteger(o.limit) || o.limit < 1 || o.limit > 500) {
    ctx.r.error("--limit must be a whole number from 1 to 500.");
    return 1;
  }
  try {
    const target = await resolveInside(root, GITHUB_SNAPSHOT_FILE, "GitHub snapshot");
    let existingSnapshot: GithubSnapshot | undefined;
    const saved = await readSmallText(target, 2_000_000);
    if (saved !== null) {
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(saved);
      } catch {
        if (!o.refresh) {
          throw new Error("Stored GitHub snapshot is malformed; pass --refresh to replace it.");
        }
        parsedJson = undefined;
      }
      const parsed = githubSnapshotSchema.safeParse(parsedJson);
      if (!parsed.success && !o.refresh) {
        throw new Error("Stored GitHub snapshot is invalid; pass --refresh to replace it.");
      }
      if (parsed.success) {
        const snapshot = parsed.data;
        if (snapshot.username.toLowerCase() === username.toLowerCase()) {
          existingSnapshot = snapshot;
        }
        if (!o.refresh) {
          const enoughRepositories =
            snapshot.repositories.length >= o.limit ||
            (snapshot.profile.publicRepositories !== undefined &&
              snapshot.profile.publicRepositories <= snapshot.repositories.length);
          if (
            snapshot.username.toLowerCase() === username.toLowerCase() &&
            snapshot.status === "fresh" &&
            Date.now() - Date.parse(snapshot.fetchedAt) < GITHUB_CACHE_TTL_MS &&
            enoughRepositories
          ) {
            ctx.r.success(`Using fresh cached GitHub data from ${snapshot.fetchedAt}.`);
            ctx.r.json({
              ok: true,
              cached: true,
              snapshot: GITHUB_SNAPSHOT_FILE,
              username,
              fetchedAt: snapshot.fetchedAt,
              repositories: snapshot.repositories.length,
              cache: "fresh",
              rateLimit: snapshot.rateLimit,
            });
            return 0;
          }
        }
      }
    }
    const provider = createGithubRestProvider();
    ctx.r.step(`Fetching public GitHub profile for ${username}`);
    const profile = await provider.getUserProfile(username, { refresh: o.refresh });
    const repos = await provider.getRepositories(username, {
      maxResults: Math.max(0, Math.min(o.limit, 500)),
      sort: "updated",
      ownership: "owner",
      refresh: o.refresh,
    });
    const snapshot = makeGithubSnapshot(
      profile.data,
      repos.data,
      profile.fetchedAt,
      provider.getRateLimitStatus(),
      profile.cache === "stale" || repos.cache === "stale" ? "stale" : "fresh",
      existingSnapshot?.contributionCalendar,
    );
    const validated = githubSnapshotSchema.safeParse(snapshot);
    if (!validated.success) throw new Error("Normalized GitHub snapshot failed validation.");
    if (!ctx.opts.dryRun) {
      await writeText(target, JSON.stringify(snapshot, null, 2) + "\n", 2_000_000, {
        root,
        allowedExtensions: [".json"],
        validate: (text) => {
          const check = githubSnapshotSchema.safeParse(JSON.parse(text));
          if (!check.success)
            throw new UnsafePathError("Normalized GitHub snapshot failed validation.");
        },
      });
    }
    ctx.r.success(
      `${ctx.opts.dryRun ? "Would save" : "Saved"} ${GITHUB_SNAPSHOT_FILE} (${repos.data.length} public repositories).`,
    );
    ctx.r.info(
      `Profile fields are preserved in ${loaded.project.config.profile}; build remains offline. Run "devblocks profile inspect" to review this snapshot.`,
    );
    ctx.r.json({
      ok: true,
      dryRun: ctx.opts.dryRun,
      snapshot: GITHUB_SNAPSHOT_FILE,
      username,
      fetchedAt: snapshot.fetchedAt,
      repositories: repos.data.length,
      cache: snapshot.status,
      rateLimit: snapshot.rateLimit,
    });
    return 0;
  } catch (e) {
    ctx.r.error(e instanceof Error ? e.message : String(e));
    return 1;
  }
}

export async function inspectGithubProfile(ctx: Ctx): Promise<number> {
  const root = path.resolve(ctx.opts.cwd);
  try {
    const target = await resolveInside(root, GITHUB_SNAPSHOT_FILE, "GitHub snapshot");
    const text = await readSmallText(target, 2_000_000);
    if (text === null) {
      ctx.r.error(
        `No stored GitHub snapshot at ${GITHUB_SNAPSHOT_FILE}. Run "devblocks profile fetch --provider github".`,
      );
      return 1;
    }
    const parsed = githubSnapshotSchema.safeParse(JSON.parse(text));
    if (!parsed.success) {
      ctx.r.error("Stored GitHub snapshot is invalid; fetch it again.");
      return 1;
    }
    ctx.r.info(
      `${parsed.data.username}: ${parsed.data.repositories.length} repositories; fetched ${parsed.data.fetchedAt}.`,
    );
    ctx.r.json(parsed.data);
    return 0;
  } catch (e) {
    ctx.r.error(e instanceof Error ? e.message : String(e));
    return 1;
  }
}

export {
  inspectArtifact,
  registryAdd,
  registryList,
  registryRemove,
  registryUpdate,
  registryValidateDir,
  searchCommunity,
  updateCommunityArtifact,
};
