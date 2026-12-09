import { expect, test } from "@playwright/test";
import { open } from "./helpers";

test("search, filter and open a component", async ({ page }) => {
  await open(page, "/components");
  await page.getByLabel("Search components").fill("skill");
  await expect(page.getByRole("link", { name: /Skill Matrix/ }).first()).toBeVisible();
  await page.getByLabel("Search components").fill("");
  const categories = page.getByRole("group", { name: "Categories" });
  await categories.getByRole("button", { name: /^Skills/ }).click();
  await expect(page.getByRole("link", { name: /Technology Stack Grid/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Profile Hero/ })).toHaveCount(0);
  await page.getByLabel("Sort").click();
  await page.getByRole("option", { name: "Name A–Z" }).click();
  await page
    .getByRole("link", { name: /Skill Matrix/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/components\/skill-matrix/);
  await expect(page.getByRole("heading", { name: "Skill Matrix", level: 1 })).toBeVisible();
  await expect(page.getByText("MIT").first()).toBeVisible();
});
