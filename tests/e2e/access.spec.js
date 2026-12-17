import { test, expect } from "@playwright/test";
import { open, micOn, holdTalk, releaseTalk } from "./helpers.js";

test("changes are announced, but not every press", async ({ page }) => {
  await open(page);
  const live = page.locator("#live");
  await page.locator('[data-voice="bear"]').click();
  await expect(live).toHaveText("Bear voice");
  await micOn(page);
  await expect(live).toHaveText("Microphone on");
  await holdTalk(page);
  await releaseTalk(page);
  await page.waitForTimeout(150);
  await expect(live).toHaveText("Microphone on");
});

test("arrow keys move through voices and sound tabs", async ({ page }) => {
  await open(page);
  await page.locator('[data-voice="normal"]').focus();
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => [window.__vt.preset().id, document.activeElement.dataset.voice])).toEqual(["mouse", "mouse"]);
  await page.keyboard.press("End");
  expect(await page.evaluate(() => window.__vt.preset().id)).toBe("robot");
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => window.__vt.preset().id)).toBe("normal");
  await expect(page.locator('#voice-strip [role=radio][tabindex="0"]')).toHaveCount(1);
  await page.locator("#sounds-btn").click();
  await page.locator('[data-tab="animals"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('[data-tab="reactions"]')).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-tab="reactions"]')).toBeFocused();
});

test("high contrast and less motion apply at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const errors = await open(page);
  await micOn(page);
  await page.locator("#settings-btn").click();
  await page.locator("#contrast-switch").click();
  expect(await page.evaluate(() => getComputedStyle(document.querySelector(".volume")).borderTopWidth)).toBe("2px");
  const moving = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
  await page.keyboard.press("Escape");
  await holdTalk(page);
  expect(await moving()).toBeGreaterThan(0);
  await releaseTalk(page);
  await page.locator("#settings-btn").click();
  await page.locator("#motion-switch").click();
  await page.keyboard.press("Escape");
  await holdTalk(page);
  expect(await moving()).toBe(0);
  await releaseTalk(page);
  expect(errors).toEqual([]);
});

test("the page can be zoomed, and contrast themes show what is selected", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page);
  expect(await page.locator('meta[name="viewport"]').getAttribute("content")).not.toMatch(/user-scalable|maximum-scale/);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('#voice-strip [aria-checked="true"]')).outlineWidth)).toBe("3px");
});
