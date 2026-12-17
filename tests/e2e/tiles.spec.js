import { test, expect } from "@playwright/test";
import { open } from "./helpers.js";

const p = (page, id) => page.evaluate((id) => parseFloat(document.querySelector(`[data-sound="${id}"]`).style.getPropertyValue("--p") || "0"), id);

test("sound groups have their own colours", async ({ page }) => {
  await open(page);
  await page.locator("#sounds-btn").click();
  const seen = new Set();
  for (const tab of ["animals", "reactions", "songs"]) {
    await page.locator(`[data-tab="${tab}"]`).click();
    seen.add(await page.evaluate(() => getComputedStyle(document.querySelector("#sounds-sheet .tile")).backgroundColor));
  }
  expect(seen.size).toBe(3);
});

test("bars show how far through a sound or song is", async ({ page }) => {
  const errors = await open(page);
  await page.locator("#sounds-btn").click();
  await page.locator('[data-sound="cow"]').click();
  await expect.poll(() => p(page, "cow")).toBeGreaterThan(0.3);
  await expect(page.locator('[data-sound="cow"]')).not.toHaveClass(/playing/, { timeout: 4000 });
  expect(await p(page, "cow")).toBe(0);
  await page.locator('[data-tab="songs"]').click();
  await page.locator('[data-sound="twinkle"]').click();
  await page.waitForTimeout(1500);
  const a = await p(page, "twinkle");
  expect(a).toBeGreaterThan(0.01);
  await page.waitForTimeout(600);
  expect(await p(page, "twinkle")).toBeGreaterThan(a);
  await page.locator('[data-sound="twinkle"]').click();
  expect(await p(page, "twinkle")).toBe(0);
  expect(errors).toEqual([]);
});

test("the full voice list says how each voice sounds", async ({ page }) => {
  await open(page);
  await page.locator(".voice.more").click();
  await expect(page.locator('#voices-sheet [data-voice="bear"] .traits')).toHaveText("deep, big");
});
