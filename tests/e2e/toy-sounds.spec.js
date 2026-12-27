import { test, expect } from "@playwright/test";
import { open } from "./helpers.js";

const quick = (page) => page.locator("[data-quick]").evaluateAll((all) => all.map((b) => b.dataset.quick));

test("each toy has its own quick sounds, and a new toy starts with the ones in use", async ({ page }) => {
  // Stars from before each toy had its own.
  const errors = await open(page, { settings: { setupDone: true, loudnessAsked: true, starSounds: ["cat"] } });
  expect(await quick(page)).toEqual(["cat"]);
  await page.locator("#sounds-btn").click();
  await expect(page.locator("#sounds-sheet")).toBeVisible();
  await expect(page.locator("#sounds-toy")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.locator("#settings-btn").click();
  await page.locator("#open-toys").click();
  await page.locator("#toy-add").click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  expect(await quick(page)).toEqual(["cat"]);

  await page.locator("#sounds-btn").click();
  await expect(page.locator("#sounds-toy")).toContainText("Toy 2");
  await page.locator('[data-tab="animals"]').click();
  await expect(page.locator('[data-star="cat"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-star="cat"]').click();
  await expect(page.locator('[data-star="cat"]')).toHaveAttribute("aria-pressed", "false");
  await page.locator('[data-star="cow"]').click();
  await page.keyboard.press("Escape");
  expect(await quick(page)).toEqual(["cow"]);
  await page.locator('[data-toy="toy-1"]').click();
  expect(await quick(page)).toEqual(["cat"]);

  await page.reload();
  await page.waitForFunction(() => !!window.__vt);
  expect(await quick(page)).toEqual(["cat"]);
  await page.locator('[data-toy="toy-2"]').click();
  expect(await quick(page)).toEqual(["cow"]);
  await page.locator('[data-quick="cow"]').click();
  await expect(page.locator('[data-quick="cow"]')).toHaveClass(/playing/);
  await page.locator("#sounds-btn").click();
  await page.locator('[data-tab="starred"]').click();
  expect(await page.locator("#sounds-sheet .tile .name").allTextContents()).toEqual(["Cow"]);
  expect(errors).toEqual([]);
});
