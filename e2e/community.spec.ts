import { expect, test } from "@playwright/test";
import {
  SAMPLE_PRESETS,
  SAMPLE_REGISTRY_INDEX,
  manifestPathForSample,
  serializeManifestCanonical,
  sha256Hex,
} from "@devblocks/registry";
import { open, expectNoHorizontalOverflow, waitForSvg } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("e2e-community")) {
      localStorage.clear();
      sessionStorage.setItem("e2e-community", "1");
    }
  });
});

test("community gallery discoverability across desktop nav, mobile nav, components registry, and command search", async ({
  page,
}) => {
  // Desktop navigation
  await open(page, "/");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Community" })
    .click();
  await expect(page).toHaveURL(/\/community/);
  await expect(
    page.getByRole("heading", { name: /Community presets & compositions/i }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // Component registry entry point
  await open(page, "/components");
  await page.getByRole("link", { name: "Explore Community Registry" }).click();
  await expect(page).toHaveURL(/\/community/);

  // Command search (⌘K / Search button)
  await open(page, "/");
  await page
    .getByRole("button", { name: /Search/ })
    .first()
    .click();
  await page.getByPlaceholder("Search components and pages…").fill("Community Registry");
  await page.getByRole("option", { name: "Community Registry" }).click();
  await expect(page).toHaveURL(/\/community/);

  // Mobile navigation
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/");
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole("navigation", { name: "Mobile" })
    .getByRole("link", { name: "Community" })
    .click();
  await expect(page).toHaveURL(/\/community/);
  await expectNoHorizontalOverflow(page);
});

test("community gallery search, filters, detail view, theme switching, and playground integration", async ({
  page,
}) => {
  await open(page, "/community");
  await expect(
    page.getByRole("heading", { name: /Community presets & compositions/i }),
  ).toBeVisible();
  await expect(page.getByText(/Local Examples Notice/i)).toBeVisible();

  // Search and filter by type
  await page.getByLabel("Search community artifacts").fill("neon");
  await expect(page.getByTestId("community-card-community.neon-profile")).toBeVisible();
  await expect(page.getByTestId("community-card-community.minimal-stats")).toHaveCount(0);

  await page.getByLabel("Search community artifacts").fill("");
  await page.getByRole("combobox", { name: "Artifact type" }).click();
  await page.getByRole("option", { name: "Community compositions" }).click();
  await expect(page.getByTestId("community-card-community.developer-portfolio")).toBeVisible();
  await expect(page.getByTestId("community-card-community.neon-profile")).toHaveCount(0);

  // Open detail page for preset
  await page.getByRole("combobox", { name: "Artifact type" }).click();
  await page.getByRole("option", { name: "All artifact types" }).click();
  await page
    .getByTestId("community-card-community.neon-profile")
    .getByRole("link", { name: /Inspect/i })
    .click();
  await expect(page).toHaveURL(/\/community\/community\.neon-profile/);
  await expect(page.getByRole("heading", { name: "Neon Profile Hero", level: 1 })).toBeVisible();
  await expect(page.getByText(/content consistency/i)).toBeVisible();

  // Switch theme on detail page
  await page.getByRole("combobox", { name: "Theme" }).click();
  await page.getByRole("option", { name: "Dracula" }).click();
  await expect(page.locator(".db-block").first()).toHaveAttribute("data-theme", "dracula");

  // Install & open in playground
  await page.getByRole("button", { name: /Install & open in playground/i }).click();
  await expect(page).toHaveURL(/\/playground/);
  await expect(page.getByText("Community (Installed)")).toBeVisible();
  await expect(page.getByText(/community\.neon-profile/)).toBeVisible();

  // Edit property in playground and verify SVG updates on the newly added community block
  const preview = await waitForSvg(page);
  void preview;
  const communityPreview = page.getByTestId("svg-preview").last();
  await expect(communityPreview).toHaveAttribute("data-status", "ready");
  const img = communityPreview.locator("img").first();
  const before = await img.getAttribute("src");
  await page.getByLabel("Tagline", { exact: true }).fill("Community playground edit");
  await expect.poll(() => img.getAttribute("src")).not.toBe(before);

  // Installed community preset persists offline across reload
  await page.reload();
  await expect(page.getByText("Community (Installed)")).toBeVisible();
});

test("mocked remote registry discovery, unavailable state, and local manifest validator", async ({
  page,
}) => {
  const remotePreset = structuredClone(SAMPLE_PRESETS[0]!);
  remotePreset.id = "remote.aurora-hero";
  remotePreset.slug = "aurora-hero";
  remotePreset.name = "Aurora Remote Hero";
  remotePreset.origin = { registryId: "aurora-registry", registryName: "Aurora Registry" };
  remotePreset.sample = false;
  const remoteText = serializeManifestCanonical(remotePreset);
  const remoteSha = sha256Hex(remoteText);

  const remoteIndex = {
    ...structuredClone(SAMPLE_REGISTRY_INDEX),
    id: "aurora-registry",
    name: "Aurora Remote Registry",
    artifactCount: 1,
    artifacts: [
      {
        ...structuredClone(SAMPLE_REGISTRY_INDEX.artifacts[0]!),
        id: remotePreset.id,
        slug: remotePreset.slug,
        name: remotePreset.name,
        manifestPath: manifestPathForSample(remotePreset),
        sha256: remoteSha,
        sample: false,
      },
    ],
  };

  let failRemote = false;
  await page.route("https://registry.example.test/**", async (route) => {
    const url = route.request().url();
    if (failRemote) {
      await route.fulfill({ status: 503, body: "Service Unavailable" });
      return;
    }
    if (url.endsWith("/registry.json")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(remoteIndex),
      });
      return;
    }
    if (url.endsWith("/manifest.json")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: remoteText });
      return;
    }
    await route.fulfill({ status: 404, body: "Not found" });
  });

  await open(page, "/community");
  await page.getByRole("button", { name: /Registry sources/i }).click();
  await page.getByLabel("Alias").fill("aurora");
  await page
    .getByLabel("Registry Index URL (HTTPS)")
    .fill("https://registry.example.test/registry.json");
  await page.getByRole("button", { name: /Add registry/i }).click();

  await expect(page.getByText("1 artifacts", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("community-card-remote.aurora-hero")).toBeVisible();

  // Simulate registry outage on refresh -> stale cache notice shown and card stays usable
  failRemote = true;
  await page.getByRole("button", { name: /Registry sources/i }).click();
  await page.getByRole("button", { name: /Refresh indexes/i }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/currently unavailable/i)).toBeVisible();
  await expect(page.getByTestId("community-card-remote.aurora-hero")).toBeVisible();

  // Check /community/submit local manifest validator
  await open(page, "/community/submit");
  await expect(page.getByText(/Manifest valid \(/)).toBeVisible();
  await page.getByLabel("Manifest JSON input").fill('{"id":"bad","script":"alert(1)"}');
  await expect(page.getByText(/Validation failed/i)).toBeVisible();
});
