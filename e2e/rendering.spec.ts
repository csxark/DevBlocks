import { expect, test } from "@playwright/test";
import { open, waitForSvg } from "./helpers";

test("the worker renders, layout.wasm loads as its own file, the SVG shows", async ({ page }) => {
  const wasm = page.waitForResponse(
    (r) => r.url().includes("layout") && r.url().includes(".wasm") && r.ok(),
  );
  const workers: string[] = [];
  page.on("worker", (w) => workers.push(w.url()));
  await open(page, "/playground");
  await waitForSvg(page);
  await wasm;
  expect(workers.some((u) => u.includes("svg-worker"))).toBe(true);
  const src = await page
    .getByTestId("svg-preview")
    .first()
    .locator("img")
    .first()
    .getAttribute("src");
  expect(src).toMatch(/^data:image\/svg\+xml/);
});

test("falls back to main-thread rendering when the worker cannot start", async ({ page }) => {
  await page.addInitScript(() => {
    class Broken {
      onmessage = null;
      onerror: (() => void) | null = null;
      postMessage() {
        setTimeout(() => this.onerror?.(), 0);
      }
      terminate() {}
    }
    (window as unknown as { Worker: unknown }).Worker = Broken;
  });
  await open(page, "/playground");
  await waitForSvg(page);
});

test("stale renders are ignored: the last edit wins", async ({ page }) => {
  await open(page, "/playground");
  const preview = await waitForSvg(page);
  const field = page.getByRole("textbox", { name: /^Display name/ });
  for (const t of ["one", "two", "three", "final value"]) await field.fill(t);
  await expect(preview).toHaveAttribute("data-status", "ready");
  await expect(preview.locator("img").first()).toHaveAttribute("alt", /final value/);
});
