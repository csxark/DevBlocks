import { z } from "zod";
import type { ContributionCalendarSnapshot, DeveloperProfile } from "../types.ts";
import { emptyProfile } from "./empty.ts";

const s = z.string().max(2000);
const githubUsername = z
  .string()
  .min(1)
  .max(39)
  .regex(/^(?:[a-zA-Z0-9]|[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,37}[a-zA-Z0-9])$/);
const contributionDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const time = Date.parse(`${value}T00:00:00Z`);
    return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
  });

export const contributionCalendarSnapshotSchema: z.ZodType<ContributionCalendarSnapshot> = z
  .object({
    source: z.literal("github"),
    username: githubUsername,
    from: contributionDate,
    to: contributionDate,
    fetchedAt: z.string().datetime({ offset: true }),
    status: z.enum(["fresh", "stale"]),
    totalContributions: z.number().int().nonnegative(),
    totalCommits: z.number().int().nonnegative(),
    totalIssueContributions: z.number().int().nonnegative(),
    totalPullRequestContributions: z.number().int().nonnegative(),
    weeks: z
      .array(
        z.object({
          firstDay: contributionDate,
          days: z
            .array(
              z.object({
                date: contributionDate,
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
  .strict()
  .superRefine((calendar, context) => {
    if (calendar.from > calendar.to) {
      context.addIssue({ code: "custom", path: ["to"], message: "Calendar range is reversed." });
    }

    let previousDate = "";
    let dailyTotal = 0;
    for (const [weekIndex, week] of calendar.weeks.entries()) {
      if (week.days.length > 0 && week.firstDay !== week.days[0]?.date) {
        context.addIssue({
          code: "custom",
          path: ["weeks", weekIndex, "firstDay"],
          message: "Calendar week start does not match its first day.",
        });
      }
      for (const [dayIndex, day] of week.days.entries()) {
        const time = Date.parse(`${day.date}T00:00:00Z`);
        if (day.date <= previousDate || new Date(time).getUTCDay() !== day.weekday) {
          context.addIssue({
            code: "custom",
            path: ["weeks", weekIndex, "days", dayIndex],
            message: "Calendar days must be ordered and match their weekday.",
          });
        }
        previousDate = day.date;
        dailyTotal += day.count;
      }
    }
    if (dailyTotal !== calendar.totalContributions) {
      context.addIssue({
        code: "custom",
        path: ["totalContributions"],
        message: "Daily contribution counts do not match the calendar total.",
      });
    }
  });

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
    githubContributionCalendar: contributionCalendarSnapshotSchema.optional(),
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
