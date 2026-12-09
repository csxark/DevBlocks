import { expect, test, type Page } from "@playwright/test";
import { open, waitForSvg } from "./helpers";

/** Pixel baselines. Never auto-approve: review the diff in playwright-report before --update-snapshots. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
});
/** Waits for the landing page entrance animation (JS-driven, so reducedMotion does not skip it). */
const settled = async (page: Page) => {
  for (const el of await page.locator("main [style*='opacity']").all())
    await expect(el).toHaveCSS("opacity", "1");
};
const mobile = async (page: Page) => page.setViewportSize({ width: 390, height: 844 });

test("landing desktop", async ({ page }) => {
  await open(page, "/");
  await settled(page);
  await expect(page).toHaveScreenshot("01-landing-desktop.png");
});
test("landing mobile", async ({ page }) => {
  await mobile(page);
  await open(page, "/");
  await settled(page);
  await expect(page).toHaveScreenshot("02-landing-mobile.png");
});
test("registry desktop", async ({ page }) => {
  await open(page, "/components");
  await expect(page).toHaveScreenshot("03-registry-desktop.png");
});
test("registry mobile", async ({ page }) => {
  await mobile(page);
  await open(page, "/components");
  await expect(page).toHaveScreenshot("04-registry-mobile.png");
});
test("component details", async ({ page }) => {
  await open(page, "/components/profile-hero");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page).toHaveScreenshot("05-component-details.png");
});
test("playground desktop + GitHub preview", async ({ page }) => {
  await open(page, "/playground");
  await waitForSvg(page);
  await expect(page).toHaveScreenshot("06-playground-desktop.png");
  await expect(page.getByTestId("canvas-frame")).toHaveScreenshot("08-github-preview.png");
});
test("playground mobile", async ({ page }) => {
  await mobile(page);
  await open(page, "/playground");
  await waitForSvg(page);
  await expect(page).toHaveScreenshot("07-playground-mobile.png");
});
test("react preview", async ({ page }) => {
  await open(page, "/playground");
  await waitForSvg(page);
  await page
    .getByRole("radiogroup", { name: "Preview mode" })
    .getByRole("radio", { name: "React" })
    .click();
  await expect(page.locator(".db-block").first()).toBeVisible();
  await expect(page.getByTestId("canvas-frame")).toHaveScreenshot("09-react-preview.png");
});
test("theme selection", async ({ page }) => {
  await open(page, "/themes");
  await expect(page).toHaveScreenshot("10-themes.png");
});
test("export modal", async ({ page }) => {
  await open(page, "/playground");
  await waitForSvg(page);
  await page.getByRole("button", { name: /Export profile/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("tab", { name: "README" })).toBeVisible();
  await expect(dialog).toHaveScreenshot("11-export-modal.png");
});
test("profile editing", async ({ page }) => {
  await open(page, "/profile");
  await expect(page).toHaveScreenshot("12-profile.png");
});
