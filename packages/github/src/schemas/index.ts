import { z } from "zod";
import { contributionCalendarSnapshotSchema } from "@devblocks/core";

export const usernameSchema = z
  .string()
  .min(1)
  .max(39)
  .regex(
    /^(?:[a-zA-Z0-9]|[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,37}[a-zA-Z0-9])$/,
    "Enter a valid GitHub username.",
  );

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const contributionLevelSchema = z.enum([
  "NONE",
  "FIRST_QUARTILE",
  "SECOND_QUARTILE",
  "THIRD_QUARTILE",
  "FOURTH_QUARTILE",
]);

export const githubContributionCalendarSchema = contributionCalendarSnapshotSchema;

export const githubUserSchema = z
  .object({
    login: z.string().min(1).max(39),
    id: z.number().int().nonnegative(),
    name: z.string().nullable().optional(),
    bio: z.string().nullable().optional(),
    avatar_url: z.string().url().optional(),
    html_url: z.string().url(),
    blog: z.string().nullable().optional(),
    company: z.string().nullable().optional(),
    location: z.string().nullable().optional(),
    followers: z.number().int().nonnegative().optional(),
    following: z.number().int().nonnegative().optional(),
    public_repos: z.number().int().nonnegative().optional(),
    public_gists: z.number().int().nonnegative().optional(),
    created_at: z.string().datetime({ offset: true }).optional(),
    updated_at: z.string().datetime({ offset: true }).optional(),
  })
  .passthrough();

export const githubRepositorySchema = z
  .object({
    id: z.number().int().nonnegative(),
    name: z.string().min(1),
    full_name: z.string().min(1),
    description: z.string().nullable().optional(),
    html_url: z.string().url(),
    homepage: z.string().nullable().optional(),
    language: z.string().nullable().optional(),
    stargazers_count: z.number().int().nonnegative().optional(),
    forks_count: z.number().int().nonnegative().optional(),
    open_issues_count: z.number().int().nonnegative().optional(),
    created_at: z.string().datetime({ offset: true }).optional(),
    updated_at: z.string().datetime({ offset: true }).optional(),
    pushed_at: z.string().datetime({ offset: true }).nullable().optional(),
    topics: z.array(z.string()).optional(),
    archived: z.boolean().optional(),
    fork: z.boolean().optional(),
    owner: z.object({ login: z.string() }).optional(),
  })
  .passthrough();

export const githubEventSchema = z
  .object({
    id: z.string(),
    type: z.string(),
    created_at: z.string().datetime({ offset: true }),
    repo: z.object({ name: z.string(), url: z.string().url() }).optional(),
    payload: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

const rateBucketSchema = z
  .object({
    limit: z.number().int().nonnegative(),
    remaining: z.number().int().nonnegative(),
    reset: z.number().int().nonnegative(),
    used: z.number().int().nonnegative().optional(),
  })
  .passthrough();

export const githubRateLimitResponseSchema = z
  .object({
    resources: z
      .object({
        core: rateBucketSchema,
        graphql: rateBucketSchema.optional(),
      })
      .passthrough(),
  })
  .passthrough();

export const graphqlContributionResponseSchema = z.object({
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

export const githubSnapshotSchema = z
  .object({
    version: z.literal(1),
    username: usernameSchema,
    fetchedAt: z.string().datetime({ offset: true }),
    status: z.enum(["fresh", "stale"]),
    profile: z.object({
      username: usernameSchema,
      userId: z.number().int().nonnegative(),
      displayName: z.string().optional(),
      bio: z.string().optional(),
      avatarUrl: z.string().url().optional(),
      profileUrl: z.string().url(),
      blogUrl: z.string().url().optional(),
      company: z.string().optional(),
      location: z.string().optional(),
      followers: z.number().int().nonnegative().optional(),
      following: z.number().int().nonnegative().optional(),
      publicRepositories: z.number().int().nonnegative().optional(),
      publicGists: z.number().int().nonnegative().optional(),
      createdAt: z.string().datetime({ offset: true }).optional(),
      updatedAt: z.string().datetime({ offset: true }).optional(),
    }),
    repositories: z.array(
      z.object({
        id: z.number().int().nonnegative(),
        name: z.string(),
        fullName: z.string(),
        description: z.string().optional(),
        url: z.string().url(),
        homepageUrl: z.string().url().optional(),
        language: z.string().optional(),
        stars: z.number().int().nonnegative().optional(),
        forks: z.number().int().nonnegative().optional(),
        openIssues: z.number().int().nonnegative().optional(),
        createdAt: z.string().datetime({ offset: true }).optional(),
        updatedAt: z.string().datetime({ offset: true }).optional(),
        pushedAt: z.string().datetime({ offset: true }).optional(),
        topics: z.array(z.string()),
        archived: z.boolean(),
        fork: z.boolean(),
      }),
    ),
    contributionCalendar: githubContributionCalendarSchema.optional(),
    rateLimit: z.object({
      limit: z.number().optional(),
      remaining: z.number().optional(),
      resetAt: z.string().optional(),
      retryAfterSeconds: z.number().optional(),
    }),
  })
  .strict()
  .refine(
    (snapshot) =>
      !snapshot.contributionCalendar ||
      snapshot.contributionCalendar.username.toLowerCase() === snapshot.username.toLowerCase(),
    { message: "Contribution calendar username must match the snapshot username." },
  );

export type GithubSnapshot = z.infer<typeof githubSnapshotSchema>;

const sourceChoiceSchema = z.enum(["manual", "github", "local-snapshot", "default"]);

export const fieldSourceSelectionSchema = z
  .object({
    displayName: sourceChoiceSchema.optional(),
    bio: sourceChoiceSchema.optional(),
    githubUrl: sourceChoiceSchema.optional(),
    blogUrl: sourceChoiceSchema.optional(),
    avatarUrl: sourceChoiceSchema.optional(),
    followers: sourceChoiceSchema.optional(),
    following: sourceChoiceSchema.optional(),
    publicRepositories: sourceChoiceSchema.optional(),
    publicGists: sourceChoiceSchema.optional(),
    skills: sourceChoiceSchema.optional(),
    projects: sourceChoiceSchema.optional(),
  })
  .strict();
