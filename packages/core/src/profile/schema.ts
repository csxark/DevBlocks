import { z } from "zod";
import type { DeveloperProfile } from "../types.ts";
import { emptyProfile } from "./empty.ts";

const s = z.string().max(2000);
export const profileSchema = z.object({
  displayName: s,
  username: s,
  githubUrl: s,
  avatarUrl: s,
  tagline: s,
  bio: s,
  links: z.array(z.object({ label: s, url: s })).max(50),
  skills: z.array(s).max(200),
  projects: z.array(z.object({ name: s, description: s, url: s, tags: z.array(s).max(50) })).max(100),
  experience: z.array(z.object({ role: s, organization: s, period: s })).max(100),
  contributions: z.array(z.object({ project: s, description: s, url: s })).max(100),
}).partial();

export type ParseResult = { ok: true; profile: DeveloperProfile } | { ok: false; error: string };

/** Parses profile JSON. Missing fields fall back to `base` (an empty profile by default) so older or partial files still load. */
export function parseProfile(input: unknown, base: DeveloperProfile = emptyProfile): ParseResult {
  const r = profileSchema.safeParse(input);
  if (!r.success) {
    const issue = r.error.issues[0];
    return { ok: false, error: issue ? `${issue.path.join(".") || "profile"}: ${issue.message}` : "Invalid profile" };
  }
  return { ok: true, profile: { ...base, ...r.data } as DeveloperProfile };
}

export function parseProfileJson(text: string, base: DeveloperProfile = emptyProfile): ParseResult {
  try { return parseProfile(JSON.parse(text), base); } catch { return { ok: false, error: "The file is not valid JSON." }; }
}

export const serializeProfile = (p: DeveloperProfile) => JSON.stringify(p, null, 2);
