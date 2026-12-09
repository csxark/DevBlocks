import type { GithubContributionRateLimit, GithubRateLimit } from "../types/index.ts";

export class GithubApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly rateLimit?: GithubRateLimit,
  ) {
    super(message);
    this.name = "GithubApiError";
  }
}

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
