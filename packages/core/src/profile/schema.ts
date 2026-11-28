import { z } from "zod";
import type { DeveloperProfile } from "../types.ts";
import { emptyProfile } from "./empty.ts";

const s = z.string().max(2000);
export const profileSchema = z
  .object({
    displayName: s,
    username: s,
    githubUrl: s,
    blogUrl: s,
    avatarUrl: s,
    tagline: s,
    bio: s,
    links: z.array(z.object({ label: s, url: s })).max(50),
    skills: z.array(s).max(200),
    projects: z
      .array(
        z.object({
          name: s,
          description: s,
          url: s,
          tags: z.array(s).max(50),
          stars: z.number().int().nonnegative().optional(),
          forks: z.number().int().nonnegative().optional(),
          language: s.optional(),
          updatedAt: z.string().datetime({ offset: true }).optional(),
          source: z.enum(["manual", "github"]).optional(),
          fetchedAt: z.string().datetime({ offset: true }).optional(),
          dataFreshness: z.enum(["fresh", "stale"]).optional(),
        }),
      )
      .max(100),
    experience: z.array(z.object({ role: s, organization: s, period: s })).max(100),
    contributions: z.array(z.object({ project: s, description: s, url: s })).max(100),
    githubStats: z
      .object({
        source: z.literal("github"),
        fetchedAt: z.string().datetime({ offset: true }),
        status: z.enum(["fresh", "stale"]),
        publicRepositories: z.number().int().nonnegative().optional(),
        followers: z.number().int().nonnegative().optional(),
        following: z.number().int().nonnegative().optional(),
        publicGists: z.number().int().nonnegative().optional(),
      })
      .optional(),
    githubContributionCalendar: z
      .object({
        source: z.literal("github"),
        username: s.max(39),
        from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        fetchedAt: z.string().datetime({ offset: true }),
        status: z.enum(["fresh", "stale"]),
        totalContributions: z.number().int().nonnegative(),
        totalCommits: z.number().int().nonnegative(),
        totalIssueContributions: z.number().int().nonnegative(),
        totalPullRequestContributions: z.number().int().nonnegative(),
        weeks: z
          .array(
            z.object({
              firstDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
              days: z
                .array(
                  z.object({
                    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
                    count: z.number().int().nonnegative(),
                    level: z.union([
                      z.literal(0),
                      z.literal(1),
                      z.literal(2),
                      z.literal(3),
                      z.literal(4),
                    ]),
                    weekday: z.number().int().min(0).max(6),
                  }),
                )
                .max(7),
            }),
          )
          .max(54),
      })
      .optional(),
    githubFieldSources: z
      .object({
        displayName: z
          .object({
            source: z.enum([
              "manual",
              "github",
              "local-snapshot",
              "sample",
              "community",
              "default",
            ]),
            fetchedAt: z.string().datetime({ offset: true }).optional(),
            status: z.enum(["fresh", "stale", "missing", "error", "sample"]).optional(),
          })
          .optional(),
        bio: z
          .object({
            source: z.enum([
              "manual",
              "github",
              "local-snapshot",
              "sample",
              "community",
              "default",
            ]),
            fetchedAt: z.string().datetime({ offset: true }).optional(),
            status: z.enum(["fresh", "stale", "missing", "error", "sample"]).optional(),
          })
          .optional(),
        githubUrl: z
          .object({
            source: z.enum([
              "manual",
              "github",
              "local-snapshot",
              "sample",
              "community",
              "default",
            ]),
            fetchedAt: z.string().datetime({ offset: true }).optional(),
            status: z.enum(["fresh", "stale", "missing", "error", "sample"]).optional(),
          })
          .optional(),
        blogUrl: z
          .object({
            source: z.enum([
              "manual",
              "github",
              "local-snapshot",
              "sample",
              "community",
              "default",
            ]),
            fetchedAt: z.string().datetime({ offset: true }).optional(),
            status: z.enum(["fresh", "stale", "missing", "error", "sample"]).optional(),
          })
          .optional(),
        avatarUrl: z
          .object({
            source: z.enum([
              "manual",
              "github",
              "local-snapshot",
              "sample",
              "community",
              "default",
            ]),
            fetchedAt: z.string().datetime({ offset: true }).optional(),
            status: z.enum(["fresh", "stale", "missing", "error", "sample"]).optional(),
          })
          .optional(),
      })
      .optional(),
  })
  .partial();

export type ParseResult = { ok: true; profile: DeveloperProfile } | { ok: false; error: string };

/** Parses profile JSON. Missing fields fall back to `base` (an empty profile by default) so older or partial files still load. */
export function parseProfile(input: unknown, base: DeveloperProfile = emptyProfile): ParseResult {
  const r = profileSchema.safeParse(input);
  if (!r.success) {
    const issue = r.error.issues[0];
    return {
      ok: false,
      error: issue ? `${issue.path.join(".") || "profile"}: ${issue.message}` : "Invalid profile",
    };
  }
  return { ok: true, profile: { ...base, ...r.data } as DeveloperProfile };
}

export function parseProfileJson(text: string, base: DeveloperProfile = emptyProfile): ParseResult {
  try {
    return parseProfile(JSON.parse(text), base);
  } catch {
    return { ok: false, error: "The file is not valid JSON." };
  }
}

export const serializeProfile = (p: DeveloperProfile) => JSON.stringify(p, null, 2);
