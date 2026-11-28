import { expect, test } from "@playwright/test";
import { open } from "./helpers";

const user = {
  login: "octocat",
  id: 583231,
  name: "The Octocat",
  bio: "A friendly GitHub mascot",
  avatar_url: "https://avatars.githubusercontent.com/u/583231?v=4",
  html_url: "https://github.com/octocat",
  blog: "https://github.blog",
  followers: 0,
  following: 12,
  public_repos: 1,
  public_gists: 0,
  created_at: "2011-01-25T18:44:36Z",
  updated_at: "2026-11-28T00:00:00Z",
};

const repository = {
  id: 1296269,
  name: "Hello-World",
  full_name: "octocat/Hello-World",
  description: "My first repository on GitHub!",
  html_url: "https://github.com/octocat/Hello-World",
  homepage: null,
  language: "JavaScript",
  stargazers_count: 0,
  forks_count: 9,
  open_issues_count: 0,
  created_at: "2011-01-26T19:01:12Z",
  updated_at: "2026-11-28T00:00:00Z",
  pushed_at: "2026-11-28T00:00:00Z",
  topics: ["demo"],
  archived: false,
  fork: false,
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear();
    localStorage.setItem(
      "devblocks.profile.v1",
      JSON.stringify({
        displayName: "",
        username: "octocat",
        githubUrl: "",
        blogUrl: "",
        avatarUrl: "",
        tagline: "My manually curated tagline",
        bio: "My manually written bio",
      }),
    );
  });
});

test("previews public data, imports selected fields, refreshes and disconnects", async ({
  page,
}, testInfo) => {
  let requests = 0;
  await page.route("https://api.github.com/**", async (route) => {
    requests++;
    const url = new URL(route.request().url());
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(url.pathname.endsWith("/repos") ? [repository] : user),
    });
  });

  await open(page, "/profile");
  await page.getByPlaceholder("GitHub username").fill("octocat");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByText("Preview: @octocat")).toBeVisible();
  await expect(page.getByText(/Public repositories: 1/)).toBeVisible();
  await expect(page.getByText(/octocat\/Hello-World/)).toBeVisible();
  const connection = page.locator("section[aria-labelledby='github-connection-title']");
  await page.setViewportSize({ width: 1280, height: 1400 });
  await connection.evaluate((element) =>
    window.scrollTo(0, window.scrollY + element.getBoundingClientRect().top - 100),
  );
  const bounds = await connection.boundingBox();
  if (!bounds) throw new Error("The GitHub connection preview is not visible.");
  await page.screenshot({
    path: testInfo.outputPath("github-connection-preview.png"),
    clip: bounds,
  });

  await page.getByRole("checkbox", { name: /octocat\/Hello-World/ }).check();
  await page.getByRole("button", { name: "Import selected data" }).click();
  await expect(page.locator("#pf-name")).toHaveValue("The Octocat");
  await expect(page.locator("#pf-tagline")).toHaveValue("My manually curated tagline");
  await expect(page.locator("#pf-bio")).toHaveValue("My manually written bio");
  await expect(page.locator("#project-0-name")).toHaveValue("Hello-World");
  await expect(page.locator("#project-0-description")).toHaveValue(
    "My first repository on GitHub!",
  );

  await page.getByRole("button", { name: "Refresh data" }).click();
  await expect.poll(() => requests).toBe(4);
  await expect(page.getByText(/Retrieved public profile and 1 repositories/)).toBeVisible();
  await page.getByRole("button", { name: "Disconnect" }).click();
  await expect(page.getByText(/GitHub snapshot disconnected and cache cleared/)).toBeVisible();
  await expect(page.getByText("Preview: @octocat")).toHaveCount(0);
});

test("surfaces API errors without substituting zero metrics", async ({ page }) => {
  await page.route("https://api.github.com/**", async (route) => {
    await route.fulfill({
      status: 404,
      contentType: "application/json",
      body: JSON.stringify({ message: "Not Found" }),
    });
  });
  await open(page, "/profile");
  await page.getByPlaceholder("GitHub username").fill("deleted-user");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("not found");
  await expect(page.getByText("Followers: 0")).toHaveCount(0);
});

test("identifies rate-limited public requests", async ({ page }) => {
  await page.route("https://api.github.com/**", async (route) => {
    await route.fulfill({
      status: 429,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Expose-Headers": "Retry-After, X-RateLimit-Remaining, X-RateLimit-Reset",
        "Retry-After": "0",
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": "2000000000",
      },
      contentType: "application/json",
      body: JSON.stringify({ message: "rate limited" }),
    });
  });
  await open(page, "/profile");
  await page.getByPlaceholder("GitHub username").fill("octocat");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("429");
  await expect(page.getByText(/Rate limit remaining: 0/)).toBeVisible();
});

test("keeps GraphQL contribution authorization unavailable when the server is unconfigured", async ({
  page,
}) => {
  await page.route("**/api/github/auth/status", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ availability: "unconfigured", enabled: false, connected: false }),
    }),
  );
  await open(page, "/profile");
  await expect(
    page.getByText(/Authorization is disabled until the server is configured/),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Connect contribution calendar/ })).toHaveCount(0);
});

test("distinguishes invalid and temporarily unavailable calendar authorization", async ({
  page,
}) => {
  let availability: "invalid" | "temporarily-unavailable" = "invalid";
  await page.route("**/api/github/auth/status", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ availability, enabled: false, connected: false }),
    }),
  );
  await open(page, "/profile");
  await expect(page.getByText(/configuration is invalid/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Connect contribution calendar/ })).toHaveCount(0);

  availability = "temporarily-unavailable";
  await page.reload();
  await expect(page.getByText(/temporarily unavailable/)).toBeVisible();
});

test("loads and explicitly imports a normalized GraphQL contribution calendar", async ({
  page,
}) => {
  const calendar = {
    source: "github",
    username: "octocat",
    from: "2025-01-01",
    to: "2025-12-31",
    fetchedAt: "2026-01-01T00:00:00Z",
    status: "fresh",
    totalContributions: 8,
    totalCommits: 5,
    totalIssueContributions: 1,
    totalPullRequestContributions: 2,
    weeks: [
      {
        firstDay: "2025-12-28",
        days: [{ date: "2025-12-28", count: 8, level: 4, weekday: 0 }],
      },
    ],
  };
  await page.route("**/api/github/auth/status", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        availability: "configured",
        enabled: true,
        connected: true,
        username: "octocat",
      }),
    }),
  );
  await page.route("**/api/github/contributions", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        calendar,
        rateLimit: { remaining: 4999 },
      }),
    }),
  );
  await open(page, "/profile");
  await page.getByRole("button", { name: "Load / refresh calendar" }).click();
  await expect(page.getByText("@octocat: 8 contributions")).toBeVisible();
  await page.getByRole("button", { name: "Import contribution calendar into profile" }).click();
  await expect(
    page.getByText("Imported the GitHub contribution calendar into your profile."),
  ).toBeVisible();
  const profile = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("devblocks.profile.v1") ?? "{}"),
  );
  expect(profile.githubContributionCalendar).toMatchObject({
    username: "octocat",
    totalContributions: 8,
    source: "github",
  });
});
