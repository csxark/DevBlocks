import { expect, type Page } from "@playwright/test";

/** Opens a page and waits until client code has hydrated (SSR pages ignore input before that). */
export async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  // React attaches __reactFiber* keys to DOM nodes once hydration has run.
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll("body *")).some((el) =>
      Object.keys(el).some((k) => k.startsWith("__reactFiber")),
    ),
  );
}

/** Fails when the page scrolls horizontally. */
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(1);
}

/** Switches the playground canvas to GitHub mode (the default is React) and waits for the Satori SVG. */
export async function waitForSvg(page: Page) {
  const github = page
    .getByRole("radiogroup", { name: "Preview mode" })
    .getByRole("radio", { name: "GitHub" });
  await expect(github).toBeVisible();
  await github.click();
  const preview = page.getByTestId("svg-preview").first();
  await expect(preview).toHaveAttribute("data-status", "ready");
  return preview;
}
