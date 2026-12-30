import { test, expect } from "@playwright/test";
import { open, micOn } from "./helpers.js";

test("settings are grouped, with every entry in reach", async ({ page }) => {
  const errors = await open(page);
  await page.locator("#settings-btn").click();
  await expect(page.locator("#settings-sheet .group")).toHaveText(["Toys", "Look", "Talking", "Sound safety", "Checks", "Remote speaker", "About"]);
  for (const id of ["open-toys", "open-handsfree", "open-loudness", "open-setup", "open-delay", "open-remote", "open-help", "backup-save"]) await expect(page.locator(`#${id}`)).toBeVisible();
  await expect(page.locator("#version")).toHaveText(/^\d+\.\d+\.\d+$/);
  await page.locator("#open-help").click();
  await page.locator("#help-sheet summary").first().click();
  await expect(page.locator("#help-sheet details").first().locator("p")).toBeVisible();
  expect(errors).toEqual([]);
});

test("finishing a check updates its entry at once", async ({ page }) => {
  await open(page);
  await page.locator("#settings-btn").click();
  await expect(page.locator('[data-when="loudnessAt"]')).toHaveText("Not done yet");
  await page.locator("#open-loudness").click();
  await page.getByRole("button", { name: "That sounds right" }).click();
  await expect(page.locator('[data-when="loudnessAt"]')).toHaveText("Done today");
});

test("a problem report has the version and no names or codes", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, { settings: { setupDone: true, remoteCode: "SECRETAB", phoneId: "f00d" } });
  await micOn(page);
  await page.evaluate(() => window.__vt.toys.update("toy-1", { name: "Rosebud" }));
  await page.locator("#settings-btn").click();
  await page.locator("#copy-report").click();
  await expect(page.locator(".toast")).toContainText("copied");
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toMatch(/Toy Voice \d/);
  expect(text).toContain("contextRate");
  for (const secret of ["SECRETAB", "Rosebud", "remoteCode", "micId", "f00d", "phoneId"]) expect(text).not.toContain(secret);
});
