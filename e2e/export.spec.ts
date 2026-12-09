import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { unzipSync, strFromU8 } from "fflate";
import { open } from "./helpers";

test("README, SVG assets and ZIP export with relative paths", async ({ page }) => {
  await open(page, "/playground");
  await page
    .getByRole("button", { name: /^(?:Export profile|Export)$/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("tab", { name: "README" })).toBeVisible();
  await expect(dialog.getByRole("tab", { name: /SVG assets \(3\)/ })).toBeVisible();
  await dialog.getByRole("tab", { name: /SVG assets/ }).click();
  await expect(dialog).toContainText("profile-hero.svg");

  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download bundle (.zip)" }).click();
  const file = await (await download).path();
  const files = unzipSync(new Uint8Array(await readFile(file)));
  const readme = strFromU8(files["README.md"]!);
  expect(readme).toMatch(/!\[[^\]]+\]\(\.\/assets\/devblocks\/profile-hero\.svg\)/);
  const svg = strFromU8(files["assets/devblocks/profile-hero.svg"]!);
  expect(svg.startsWith("<svg")).toBe(true);
  expect(svg).toContain("<title>");
  expect(Object.keys(files)).toEqual(
    expect.arrayContaining(["DeveloperProfile.tsx", "devblocks.json"]),
  );
});
