import { expect, test } from "@playwright/test";
import { open, waitForSvg } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("e2e")) {
      localStorage.clear();
      sessionStorage.setItem("e2e", "1");
    }
  });
});

test("edit, theme, modes, duplicate, reorder, save and persist", async ({ page }) => {
  await open(page, "/playground");
  const preview = await waitForSvg(page);
  const img = preview.locator("img").first();
  const before = await img.getAttribute("src");

  // Satori draws text as paths, so the edit shows up as a different image (and, for the name, in the alt text).
  await page.getByLabel("Tagline", { exact: true }).fill("Building open tools");
  await expect.poll(() => img.getAttribute("src")).not.toBe(before);
  await page.getByRole("textbox", { name: /^Display name/ }).fill("E2E Person");
  await expect(img).toHaveAttribute("alt", /E2E Person/);

  const lightSrc = await img.getAttribute("src");
  await page.getByRole("combobox", { name: "Theme", exact: true }).click();
  await page.getByRole("option", { name: "Dracula" }).click();
  await expect.poll(() => img.getAttribute("src")).not.toBe(lightSrc);

  const modes = page.getByRole("radiogroup", { name: "Preview mode" });
  await modes.getByRole("radio", { name: "React" }).click();
  await expect(page.locator(".db-block").first()).toBeVisible();
  await modes.getByRole("radio", { name: "Mobile" }).click();
  await expect(page.getByTestId("canvas-frame")).toHaveAttribute("style", /375px/);
  await modes.getByRole("radio", { name: "GitHub" }).click();
  await waitForSvg(page);

  const layers = page.getByRole("button", { name: "Move down" });
  const count = await layers.count();
  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(page.getByRole("button", { name: "Move down" })).toHaveCount(count + 1);
  await page.getByRole("button", { name: "Move down" }).first().click();

  await page.getByRole("button", { name: "Composition actions" }).click();
  await page.getByRole("menuitem", { name: "Save as copy…" }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("E2E profile");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByLabel("Saved compositions")).toContainText("E2E profile");

  await page.reload();
  await expect(page.getByLabel("Saved compositions")).toContainText("E2E profile");
  await expect(page.getByRole("button", { name: "Move down" })).toHaveCount(count + 1);
});
