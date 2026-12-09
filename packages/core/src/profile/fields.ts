import type { DeveloperProfile, ProfileField, PropValue } from "../types.ts";

/** Terminal intro lines generated from the profile. */
function terminalLines(p: DeveloperProfile): string[] {
  const out = ["$ whoami", p.displayName || p.username];
  if (p.tagline) out.push(p.tagline);
  if (p.skills.length) out.push("$ cat skills.txt", p.skills.slice(0, 6).join(" · "));
  if (p.projects.length)
    out.push(
      "$ ls projects/",
      p.projects
        .slice(0, 4)
        .map((x) => x.name)
        .join("  "),
    );
  return out;
}

/**
 * The only profile reads a manifest can ask for. Manifests name a field; the extraction code lives here,
 * so registry data never carries executable functions.
 */
export const PROFILE_FIELDS: Readonly<Record<ProfileField, (p: DeveloperProfile) => PropValue>> = {
  displayName: (p) => p.displayName,
  username: (p) => p.username,
  tagline: (p) => p.tagline,
  bio: (p) => p.bio,
  avatarUrl: (p) => p.avatarUrl,
  githubUrl: (p) => p.githubUrl,
  blogUrl: (p) => p.blogUrl ?? "",
  skills: (p) => p.skills,
  "links.url": (p) => p.links.map((l) => l.url),
  "projects.0.name": (p) => p.projects[0]?.name ?? "",
  "projects.0.description": (p) => p.projects[0]?.description ?? "",
  "projects.0.url": (p) => p.projects[0]?.url ?? "",
  "projects.0.tags": (p) => p.projects[0]?.tags ?? [],
  "projects.0.stars": (p) => p.projects[0]?.stars ?? 0,
  "projects.0.source": (p) => p.projects[0]?.source ?? "manual",
  "projects.0.starsAvailable": (p) => p.projects[0]?.stars !== undefined,
  "projects.0.forks": (p) => p.projects[0]?.forks ?? 0,
  "projects.0.updatedAt": (p) => p.projects[0]?.updatedAt ?? "",
  "projects.0.dataFreshness": (p) => p.projects[0]?.dataFreshness ?? "",
  "contributions.summary": (p) =>
    p.contributions.map((c) => (c.description ? `${c.project} — ${c.description}` : c.project)),
  "githubStats.publicRepositories": (p) =>
    p.githubStats?.publicRepositories === undefined ? "" : String(p.githubStats.publicRepositories),
  "githubStats.followers": (p) =>
    p.githubStats?.followers === undefined ? "" : String(p.githubStats.followers),
  "githubStats.following": (p) =>
    p.githubStats?.following === undefined ? "" : String(p.githubStats.following),
  "githubStats.publicGists": (p) =>
    p.githubStats?.publicGists === undefined ? "" : String(p.githubStats.publicGists),
  "githubStats.status": (p) => p.githubStats?.status ?? "unavailable",
  "githubStats.fetchedAt": (p) => p.githubStats?.fetchedAt ?? "",
  "terminal.lines": terminalLines,
};

export const isProfileField = (v: unknown): v is ProfileField =>
  typeof v === "string" && Object.hasOwn(PROFILE_FIELDS, v);

export function readProfileField(profile: DeveloperProfile, field: ProfileField): PropValue {
  const read = PROFILE_FIELDS[field];
  return read(profile);
}
