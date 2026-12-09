import { GithubContributionError } from "./client/errors.ts";
import { createCacheStore } from "./cache/index.ts";
import { executeGithubGraphql } from "./graphql/client.ts";
import { CONTRIBUTION_CALENDAR_QUERY } from "./graphql/queries/contribution-calendar.ts";
import {
  dateSchema,
  githubContributionCalendarSchema,
  graphqlContributionResponseSchema,
  usernameSchema,
} from "./schemas/index.ts";
import type {
  GithubContributionCalendar,
  GithubContributionRateLimit,
  GithubContributionResult,
} from "./types/index.ts";

export { GithubContributionError } from "./client/errors.ts";
export { githubContributionCalendarSchema } from "./schemas/index.ts";
export type {
  GithubContributionCalendar,
  GithubContributionRateLimit,
  GithubContributionResult,
} from "./types/index.ts";

export const GITHUB_CONTRIBUTION_CACHE_TTL_MS = 6 * 60 * 60_000;
export const GITHUB_CONTRIBUTION_CACHE_STALE_MS = 7 * 24 * 60 * 60_000;

const levelValues = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
} as const;

type CacheEntry = {
  calendar: GithubContributionCalendar;
  rateLimit: GithubContributionRateLimit;
  storedAt: number;
};

export type GithubContributionProviderOptions = {
  token: string;
  fetch?: typeof fetch | undefined;
  endpoint?: string | undefined;
  apiVersion?: string | undefined;
  timeoutMs?: number | undefined;
  maxResponseBytes?: number | undefined;
  ttlMs?: number | undefined;
  staleMs?: number | undefined;
  now?: (() => number) | undefined;
  cache?: Map<string, CacheEntry> | undefined;
  pending?: Map<string, Promise<GithubContributionResult>> | undefined;
};

function defaultRange(now: number): { from: string; to: string } {
  const end = new Date(now);
  const start = new Date(now - 364 * 24 * 60 * 60 * 1000);
  return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
}

function normalizeRange(
  options: { from?: string | undefined; to?: string | undefined },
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
  const now = options.now ?? Date.now;
  const ttlMs = options.ttlMs ?? GITHUB_CONTRIBUTION_CACHE_TTL_MS;
  const staleMs = options.staleMs ?? GITHUB_CONTRIBUTION_CACHE_STALE_MS;
  const cache = createCacheStore<CacheEntry>(options.cache);
  const pending = options.pending ?? new Map<string, Promise<GithubContributionResult>>();

  const getContributionCalendar = async (
    usernameInput: string,
    rangeOptions: {
      from?: string | undefined;
      to?: string | undefined;
      signal?: AbortSignal | undefined;
    } = {},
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
      void perform(username, range, key, rangeOptions.signal).catch(() => undefined);
      return { calendar: { ...cached.calendar, status: "stale" }, rateLimit: cached.rateLimit };
    }
    try {
      return await perform(username, range, key, rangeOptions.signal);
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
    signal?: AbortSignal,
  ): Promise<GithubContributionResult> => {
    const running = pending.get(key);
    if (running) return running;
    const task = (async () => {
      const { payload, rateLimit, status } = await executeGithubGraphql(
        {
          token: options.token,
          fetch: options.fetch,
          endpoint: options.endpoint,
          apiVersion: options.apiVersion,
          timeoutMs: options.timeoutMs,
          maxResponseBytes: options.maxResponseBytes,
        },
        CONTRIBUTION_CALENDAR_QUERY,
        {
          login: username,
          from: `${range.from}T00:00:00Z`,
          to: `${range.to}T23:59:59Z`,
        },
        graphqlContributionResponseSchema,
        signal,
      );

      // GitHub GraphQL can return HTTP 200 alongside an errors array.
      if (payload.errors?.length) {
        const error = payload.errors[0]!;
        const errStatus = error.type === "RATE_LIMITED" ? 403 : undefined;
        throw new GithubContributionError(
          errStatus
            ? "GitHub GraphQL rate limit reached."
            : "GitHub could not provide this contribution calendar.",
          errStatus,
          rateLimit,
        );
      }

      const user = payload.data?.user;
      if (!user) throw new GithubContributionError("GitHub user was not found.", 404, rateLimit);
      if (user.login.toLowerCase() !== username.toLowerCase()) {
        throw new GithubContributionError("GitHub returned data for a different account.");
      }

      const collection = user.contributionsCollection;
      const fetchedAt = new Date(now()).toISOString();
      const calendarResult = githubContributionCalendarSchema.safeParse({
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

      if (!calendarResult.success) {
        const integrityFailure = calendarResult.error.issues.some(
          (issue) =>
            issue.message.includes("Calendar") ||
            issue.message.includes("contribution counts do not match"),
        );
        throw new GithubContributionError(
          integrityFailure
            ? "GitHub returned an internally inconsistent contribution calendar."
            : "GitHub returned an unexpected contribution response.",
          status,
          rateLimit,
        );
      }

      const calendar = calendarResult.data;
      const currentRateLimit: GithubContributionRateLimit = {
        ...rateLimit,
        ...(payload.data?.rateLimit?.limit !== undefined
          ? { limit: payload.data.rateLimit.limit }
          : {}),
        ...(payload.data?.rateLimit?.remaining !== undefined
          ? { remaining: payload.data.rateLimit.remaining }
          : {}),
        ...(payload.data?.rateLimit?.resetAt ? { resetAt: payload.data.rateLimit.resetAt } : {}),
        ...(payload.data?.rateLimit?.cost !== undefined
          ? { cost: payload.data.rateLimit.cost }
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
