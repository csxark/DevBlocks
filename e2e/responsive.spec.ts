import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, open, waitForSvg } from "./helpers";

const SIZES = [
  [360, 800],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 800],
  [1440, 900],
] as const;

for (const [width, height] of SIZES) {
  test(`${width}×${height}: no overflow, readable controls, panels reachable`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const path of ["/", "/components", "/react"]) {
      await open(page, path);
      await expectNoHorizontalOverflow(page);
    }
    await open(page, "/playground");
    await waitForSvg(page);
    await expectNoHorizontalOverflow(page);
    if (width < 768) {
      const tabs = page.getByRole("tablist", { name: "Playground panels" });
      for (const name of ["Components", "Properties", "Preview"]) {
        await tabs.getByRole("tab", { name }).click();
        await expect(tabs.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
      }
    }
    const box = await page
      .getByRole("button", { name: /Export/ })
      .first()
      .boundingBox();
    expect(box && box.height).toBeGreaterThanOrEqual(32);
    const img = await page.getByTestId("svg-preview").first().locator("img").first().boundingBox();
    expect(img && img.width).toBeLessThanOrEqual(width);
  });
}
