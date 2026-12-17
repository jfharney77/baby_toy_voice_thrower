import { test, expect } from "@playwright/test";
import { open, micOn, peakOver, holdTalk, releaseTalk, peak } from "./helpers.js";

test("Listen plays the voice with the microphone off, then stops", async ({ page }) => {
  const errors = await open(page);
  await page.locator(".voice.more").click();
  await page.locator("#voice-listen").click();
  await page.waitForFunction(() => window.__vt.engine.ready && window.__vt.engine._preview);
  expect(await peakOver(page, 900)).toBeGreaterThan(0.01);
  expect(await page.evaluate(() => window.__vt.engine.micOn)).toBe(false);
  await page.waitForFunction(() => !window.__vt.engine._preview);
  await page.waitForTimeout(400);
  expect(await peakOver(page, 250)).toBe(0);
  expect(errors).toEqual([]);
});

test("Listen unplugs an open microphone and gives it back; talking cuts in", async ({ page }) => {
  await open(page);
  await micOn(page);
  await page.evaluate(() => window.__vt.listen());
  await holdTalk(page);
  expect(await page.evaluate(() => window.__vt.engine._preview)).toBe(null);
  await expect.poll(() => peak(page)).toBeGreaterThan(0.01);
  await releaseTalk(page);
  await page.evaluate(() => window.__vt.listen());
  await page.waitForFunction(() => !window.__vt.engine._preview, null, { timeout: 4000 });
  await page.waitForTimeout(300);
  expect(await peakOver(page, 250)).toBe(0); // the gate is shut again
});

test("recently used voices are listed newest first", async ({ page }) => {
  await open(page);
  await page.evaluate(() => ["bear", "mouse", "bear", "fairy"].forEach((v) => window.__vt.selectVoice(v)));
  await page.reload();
  await page.waitForFunction(() => !!window.__vt);
  await page.locator(".voice.more").click();
  expect(await page.locator("[data-recent]").evaluateAll((e) => e.map((x) => x.dataset.recent))).toEqual(["fairy", "bear", "mouse"]);
  await page.locator('#voice-sort [data-value="name"]').click();
  await expect(page.locator("#voices-sheet .grid .name").first()).toHaveText("Alien");
});

test("a picture can be chosen for a voice", async ({ page }) => {
  await open(page);
  await page.locator(".voice.more").click();
  await page.locator("#voices-sheet .pill.primary").click();
  await page.locator(".picture").click();
  await page.locator('[data-picture="🐢"]').click();
  await expect(page.locator(".picture")).toHaveText("🐢");
  await page.locator("#designer-sheet .pill.primary").click();
  expect(await page.evaluate(() => window.__vt.preset().emoji)).toBe("🐢");
});
