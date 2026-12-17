import { test, expect } from "@playwright/test";
import { open, micOn, holdTalk, releaseTalk, peak, peakOver, CEILING } from "./helpers.js";

const level = (page) => page.evaluate(() => window.__vt.engine.level);

test("sensitivity raises the level and is remembered; the ceiling holds", async ({ page }) => {
  const errors = await open(page);
  await micOn(page);
  await page.locator("#settings-btn").click();
  await page.waitForTimeout(300);
  const before = await level(page);
  expect(await page.locator("#mic-meter span").evaluate((e) => parseFloat(e.style.width))).toBeGreaterThan(5);
  expect(await peakOver(page, 300)).toBe(0); // the toy stays silent
  await page.locator("#mic-gain").fill("2");
  await page.waitForTimeout(400);
  expect((await level(page)) / before).toBeCloseTo(2, 0);
  await page.locator("#mic-gain").fill("3");
  await page.keyboard.press("Escape");
  await page.locator("#volume").fill("1");
  await holdTalk(page);
  expect(await peakOver(page, 600)).toBeLessThanOrEqual(CEILING + 1e-6);
  await releaseTalk(page);
  await page.reload();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("vt.settings.v1")).micGain)).toBe(3);
  expect(errors).toEqual([]);
});

test("a shout and a dead microphone each get a hint", async ({ page }) => {
  await open(page);
  await micOn(page);
  await holdTalk(page);
  await page.waitForTimeout(400);
  await expect(page.locator("#hint")).toContainText("Hold the button");
  await page.evaluate(() => (window.__vt.engine.rawPeak = () => 1));
  await expect(page.locator("#hint")).toContainText("very loud");
  await releaseTalk(page);
  await page.evaluate(() => (window.__vt.engine.rawPeak = () => 0));
  await page.waitForTimeout(3200);
  await holdTalk(page);
  await expect(page.locator("#banner-text")).toContainText("not picking anything up", { timeout: 4000 });
  await page.evaluate(() => (window.__vt.engine.rawPeak = () => 0.3));
  await expect(page.locator("#hint")).toContainText("Hold the button");
  await releaseTalk(page);
});

test("an idle microphone is released, and one press brings it back", async ({ page }) => {
  await open(page);
  await micOn(page);
  await page.evaluate(() => window.__vt.checkIdle());
  expect(await page.evaluate(() => window.__vt.engine.micOn)).toBe(true);
  await page.evaluate(() => {
    window.__vt.lastUse = Date.now() - 16 * 60000;
    window.__vt.checkIdle();
  });
  await expect(page.locator("#mic-pill")).toHaveText("Mic off");
  await expect(page.locator(".toast")).toContainText("not in use");
  await micOn(page);
  await holdTalk(page);
  await expect.poll(() => peak(page)).toBeGreaterThan(0.01);
  await releaseTalk(page);
});
