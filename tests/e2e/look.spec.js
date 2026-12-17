import { test, expect } from "@playwright/test";
import { open, micOn } from "./helpers.js";

const bg = (page, sel = "body") => page.evaluate((s) => getComputedStyle(document.querySelector(s)).backgroundColor, sel);
const openSettings = (page) => page.locator("#settings-btn").click();

test("theme, colour and text size apply at once and are remembered", async ({ page }) => {
  const errors = await open(page);
  await openSettings(page);
  const light = await bg(page);
  const hint = () => page.evaluate(() => parseFloat(getComputedStyle(document.querySelector("#hint")).fontSize));
  const size = await hint();
  await page.locator('#theme-choice [data-value="dark"]').click();
  await page.locator('[data-accent="blue"]').click();
  await page.locator('#text-choice [data-value="1.3"]').click();
  const dark = await bg(page);
  expect(dark).not.toBe(light);
  expect(await hint()).toBeCloseTo(size * 1.3, 1);
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.reload();
  await page.waitForFunction(() => !!window.__vt);
  expect(await bg(page)).toBe(dark);
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--accent"))).toBe("#7db4fb");
  expect(errors).toEqual([]);
});

test("the moon button dims the page and is remembered", async ({ page }) => {
  await open(page);
  await page.locator("#dim-btn").click();
  await expect(page.locator("#dim-btn")).toHaveAttribute("aria-pressed", "true");
  expect(await bg(page)).toBe("rgb(8, 6, 4)");
  await page.reload();
  expect(await bg(page)).toBe("rgb(8, 6, 4)");
});

test("the Talk button takes the colour of the voice unless told not to", async ({ page }) => {
  await open(page);
  await micOn(page);
  const look = () => page.evaluate(() => getComputedStyle(document.querySelector("#talk")).backgroundImage);
  const normal = await look();
  await page.locator('[data-voice="mouse"]').click();
  const mouse = await look();
  expect(mouse).not.toBe(normal);
  await openSettings(page);
  await page.locator("#tint-switch").click();
  expect(await look()).not.toBe(mouse);
});
