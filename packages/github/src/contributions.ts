import { z } from "zod";
import type { ContributionCalendarSnapshot } from "@devblocks/core";

export const GITHUB_CONTRIBUTION_CACHE_TTL_MS = 6 * 60 * 60_000;
export const GITHUB_CONTRIBUTION_CACHE_STALE_MS = 7 * 24 * 60 * 60_000;

const usernameSchema = z
  .string()
  .min(1)
  .max(39)
  .regex(/^(?:[a-zA-Z0-9]|[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,37}[a-zA-Z0-9])$/);
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const contributionLevelSchema = z.enum([
  "NONE",
  "FIRST_QUARTILE",
  "SECOND_QUARTILE",
  "THIRD_QUARTILE",
  "FOURTH_QUARTILE",
]);
const levelValues = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
} as const;

export const githubContributionCalendarSchema: z.ZodType<ContributionCalendarSnapshot> = z
  .object({
    source: z.literal("github"),
    username: usernameSchema,
    from: dateSchema,
    to: dateSchema,
    fetchedAt: z.string().datetime({ offset: true }),
    status: z.enum(["fresh", "stale"]),
    totalContributions: z.number().int().nonnegative(),
    totalCommits: z.number().int().nonnegative(),
    totalIssueContributions: z.number().int().nonnegative(),
    totalPullRequestContributions: z.number().int().nonnegative(),
    weeks: z
      .array(
        z.object({
          firstDay: dateSchema,
          days: z
            .array(
              z.object({
                date: dateSchema,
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
  .strict();

export type GithubContributionCalendar = ContributionCalendarSnapshot;
export type GithubContributionRateLimit = {
  limit?: number;
  remaining?: number;
  resetAt?: string;
  cost?: number;
};
export type GithubContributionResult = {
  calendar: GithubContributionCalendar;
  rateLimit: GithubContributionRateLimit;
};

const graphqlResponseSchema = z.object({
  data: z
    .object({
      user: z
        .object({
          login: usernameSchema,
          contributionsCollection: z.object({
            contributionCalendar: z.object({
              totalContributions: z.number().int().nonnegative(),
              weeks: z
                .array(
                  z.object({
                    firstDay: dateSchema,
                    contributionDays: z
                      .array(
                        z.object({
                          date: dateSchema,
                          contributionCount: z.number().int().nonnegative(),
                          contributionLevel: contributionLevelSchema,
                          weekday: z.number().int().min(0).max(6),
                        }),
                      )
                      .max(7),
                  }),
                )
                .max(54),
            }),
            totalCommitContributions: z.number().int().nonnegative(),
            totalIssueContributions: z.number().int().nonnegative(),
            totalPullRequestContributions: z.number().int().nonnegative(),
          }),
        })
        .nullable(),
      rateLimit: z
        .object({
          limit: z.number().optional(),
          remaining: z.number().optional(),
          resetAt: z.string().datetime({ offset: true }).optional(),
          cost: z.number().optional(),
        })
        .optional(),
    })
    .optional(),
  errors: z
    .array(z.object({ message: z.string(), type: z.string().optional() }).passthrough())
    .optional(),
});

type CacheEntry = {
  calendar: GithubContributionCalendar;
  rateLimit: GithubContributionRateLimit;
  storedAt: number;
};
type GithubContributionProviderOptions = {
  token: string;
  fetch?: typeof fetch;
  ttlMs?: number;
  staleMs?: number;
  now?: () => number;
  cache?: Map<string, CacheEntry>;
  pending?: Map<string, Promise<GithubContributionResult>>;
};

export class GithubContributionError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly rateLimit: GithubContributionRateLimit = {},
  ) {
    super(message);
    this.name = "GithubContributionError";
  }
}

function defaultRange(now: number): { from: string; to: string } {
  const end = new Date(now);
  const start = new Date(now - 364 * 24 * 60 * 60 * 1000);
  return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
}

function normalizeRange(
  options: { from?: string; to?: string },
  now: number,
): { from: string; to: string } {
  const defaults = defaultRange(now);
  const from = options.from ?? defaults.from;
  const to = options.to ?? defaults.to;
  if (!dateSchema.safeParse(from).success || !dateSchema.safeParse(to).success) {
    throw new GithubContributionError("Contribution dates must use YYYY-MM-DD.");
  }
  const startTime = Date.parse(`${from}T00:00:00Z`);
  const endTime = Date.parse(`${to}T00:00:00Z`);
  if (
    !Number.isFinite(startTime) ||
    !Number.isFinite(endTime) ||
    new Date(startTime).toISOString().slice(0, 10) !== from ||
    new Date(endTime).toISOString().slice(0, 10) !== to ||
    startTime > endTime ||
    endTime - startTime > 366 * 24 * 60 * 60 * 1000
  ) {
    throw new GithubContributionError(
      "Contribution range must be valid and no longer than 367 days.",
    );
  }
  return { from, to };
}

export function createGithubGraphqlContributionProvider(
  options: GithubContributionProviderOptions,
) {
  const fetcher = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  const ttlMs = options.ttlMs ?? GITHUB_CONTRIBUTION_CACHE_TTL_MS;
  const staleMs = options.staleMs ?? GITHUB_CONTRIBUTION_CACHE_STALE_MS;
  const cache = options.cache ?? new Map<string, CacheEntry>();
  const pending = options.pending ?? new Map<string, Promise<GithubContributionResult>>();

  const getContributionCalendar = async (
    usernameInput: string,
    rangeOptions: { from?: string; to?: string } = {},
  ): Promise<GithubContributionResult> => {
    const username = usernameSchema.parse(usernameInput);
    const range = normalizeRange(rangeOptions, now());
    const key = `${username.toLowerCase()}:${range.from}:${range.to}`;
    const cached = cache.get(key);
    const age = cached ? now() - cached.storedAt : Infinity;
    if (cached && age >= 0 && age < ttlMs) {
      return {
        calendar: { ...cached.calendar, status: "fresh" },
        rateLimit: cached.rateLimit,
      };
    }
    if (cached && age >= 0 && age < staleMs) {
      void perform(username, range, key).catch(() => undefined);
      return { calendar: { ...cached.calendar, status: "stale" }, rateLimit: cached.rateLimit };
    }
    try {
      return await perform(username, range, key);
    } catch (error) {
      if (cached && now() - cached.storedAt >= 0 && now() - cached.storedAt < staleMs) {
        return { calendar: { ...cached.calendar, status: "stale" }, rateLimit: cached.rateLimit };
      }
      throw error;
    }
  };

  const perform = async (
    username: string,
    range: { from: string; to: string },
    key: string,
  ): Promise<GithubContributionResult> => {
    const running = pending.get(key);
    if (running) return running;
    const task = (async () => {
      let response: Response;
      try {
        response = await fetcher("https://api.github.com/graphql", {
          method: "POST",
          headers: {
            Accept: "application/vnd.github+json",
            "Content-Type": "application/json",
            Authorization: `Bearer ${options.token}`,
          },
          body: JSON.stringify({
            query: `query ContributionCalendar($login: String!, $from: DateTime!, $to: DateTime!) {
              user(login: $login) {
                login
                contributionsCollection(from: $from, to: $to) {
                  contributionCalendar {
                    totalContributions
                    weeks {
                      firstDay
                      contributionDays { date contributionCount contributionLevel weekday }
                    }
                  }
                  totalCommitContributions
                  totalIssueContributions
                  totalPullRequestContributions
                }
              }
              rateLimit { limit remaining resetAt cost }
            }`,
            variables: {
              login: username,
              from: `${range.from}T00:00:00Z`,
              to: `${range.to}T23:59:59Z`,
            },
          }),
        });
      } catch {
        throw new GithubContributionError("Could not reach the GitHub GraphQL API.");
      }

      const readNumber = (name: string) => {
        const value = response.headers.get(name);
        return value !== null && value !== "" && Number.isFinite(Number(value))
          ? Number(value)
          : undefined;
      };
      const reset = readNumber("x-ratelimit-reset");
      const limit = readNumber("x-ratelimit-limit");
      const remaining = readNumber("x-ratelimit-remaining");
      const cost = readNumber("x-ratelimit-cost");
      const rateLimit: GithubContributionRateLimit = {
        ...(limit !== undefined ? { limit } : {}),
        ...(remaining !== undefined ? { remaining } : {}),
        ...(reset !== undefined ? { resetAt: new Date(reset * 1000).toISOString() } : {}),
        ...(cost !== undefined ? { cost } : {}),
      };
      if (!response.ok) {
        const retryAfter = response.headers.get("retry-after");
        throw new GithubContributionError(
          `GitHub GraphQL request failed (${response.status})${retryAfter ? `; retry after ${retryAfter} seconds` : ""}.`,
          response.status,
          rateLimit,
        );
      }

      let raw: unknown;
      try {
        raw = await response.json();
      } catch {
        throw new GithubContributionError(
          "GitHub returned malformed GraphQL JSON.",
          response.status,
          rateLimit,
        );
      }
      const parsed = graphqlResponseSchema.safeParse(raw);
      if (!parsed.success) {
        throw new GithubContributionError(
          "GitHub returned an unexpected contribution response.",
          response.status,
          rateLimit,
        );
      }
      if (parsed.data.errors?.length) {
        const error = parsed.data.errors[0]!;
        const status = error.type === "RATE_LIMITED" ? 403 : undefined;
        throw new GithubContributionError(
          status
            ? "GitHub GraphQL rate limit reached."
            : "GitHub could not provide this contribution calendar.",
          status,
          rateLimit,
        );
      }
      const user = parsed.data.data?.user;
      if (!user) throw new GithubContributionError("GitHub user was not found.", 404, rateLimit);
      if (user.login.toLowerCase() !== username.toLowerCase()) {
        throw new GithubContributionError("GitHub returned data for a different account.");
      }
      const collection = user.contributionsCollection;
      const fetchedAt = new Date(now()).toISOString();
      const calendar = githubContributionCalendarSchema.parse({
        source: "github",
        username: user.login,
        ...range,
        fetchedAt,
        status: "fresh",
        totalContributions: collection.contributionCalendar.totalContributions,
        totalCommits: collection.totalCommitContributions,
        totalIssueContributions: collection.totalIssueContributions,
        totalPullRequestContributions: collection.totalPullRequestContributions,
        weeks: collection.contributionCalendar.weeks.map((week) => ({
          firstDay: week.firstDay,
          days: week.contributionDays.map((day) => ({
            date: day.date,
            count: day.contributionCount,
            level: levelValues[day.contributionLevel],
            weekday: day.weekday,
          })),
        })),
      });
      const currentRateLimit: GithubContributionRateLimit = {
        ...rateLimit,
        ...(parsed.data.data?.rateLimit?.limit !== undefined
          ? { limit: parsed.data.data.rateLimit.limit }
          : {}),
        ...(parsed.data.data?.rateLimit?.remaining !== undefined
          ? { remaining: parsed.data.data.rateLimit.remaining }
          : {}),
        ...(parsed.data.data?.rateLimit?.resetAt
          ? { resetAt: parsed.data.data.rateLimit.resetAt }
          : {}),
        ...(parsed.data.data?.rateLimit?.cost !== undefined
          ? { cost: parsed.data.data.rateLimit.cost }
          : {}),
      };
      cache.set(key, { calendar, rateLimit: currentRateLimit, storedAt: now() });
      return { calendar, rateLimit: currentRateLimit };
    })();
    pending.set(key, task);
    try {
      return await task;
    } finally {
      if (pending.get(key) === task) pending.delete(key);
    }
  };

  return { getContributionCalendar };
}
