import { test, expect } from "@playwright/test";
import { open, micOn, holdTalk, releaseTalk } from "./helpers.js";

const talking = (page) => page.evaluate(() => window.__vt.engine.talking);
async function slide(page, dx, dy) {
  await holdTalk(page);
  const b = await page.locator("#talk").boundingBox();
  await page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 4 });
  await releaseTalk(page);
}

test("sliding up locks talking on; a tap ends it; sideways does not lock", async ({ page }) => {
  const errors = await open(page);
  await micOn(page);
  await slide(page, 110, -20);
  expect(await talking(page)).toBe(false);
  await slide(page, 5, -100);
  expect(await talking(page)).toBe(true);
  await expect(page.locator("#talk-label")).toHaveText("Locked on. Tap to stop");
  await page.locator("#talk").click();
  expect(await talking(page)).toBe(false);
  await expect(page.locator("#talk-label")).toHaveText("Hold to talk");
  expect(errors).toEqual([]);
});

test("a lock ends by itself, when a sheet opens, and when the page is hidden", async ({ page }) => {
  await open(page);
  await micOn(page);
  await page.evaluate(() => (window.__vt.latch.limitMs = 1500));
  await slide(page, 0, -100);
  await expect(page.locator("#talk-label")).toContainText("Stopping in");
  await expect.poll(() => talking(page), { timeout: 4000 }).toBe(false);
  await page.evaluate(() => (window.__vt.latch.limitMs = 60000));
  await slide(page, 0, -100);
  await page.locator("#settings-btn").click();
  expect(await talking(page)).toBe(false);
  await page.keyboard.press("Escape");
  await slide(page, 0, -100);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(await talking(page)).toBe(false);
});

test("talking vibrates on press and release, unless switched off", async ({ page }) => {
  await open(page, { init: () => {
    window.__buzz = [];
    navigator.vibrate = (p) => window.__buzz.push(p);
  } });
  await micOn(page);
  await holdTalk(page);
  await releaseTalk(page);
  expect(await page.evaluate(() => window.__buzz.length)).toBe(2);
  await page.locator("#settings-btn").click();
  await page.locator("#vibrate-switch").click();
  await page.keyboard.press("Escape");
  await holdTalk(page);
  await releaseTalk(page);
  expect(await page.evaluate(() => window.__buzz.length)).toBe(2);
});

test("Space talks, numbers pick voices, and neither interferes with typing", async ({ page }) => {
  await open(page);
  await micOn(page);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.down(" ");
  await page.waitForFunction(() => window.__vt.engine.talking);
  await page.keyboard.up(" ");
  expect(await talking(page)).toBe(false);
  await page.keyboard.press("2");
  expect(await page.evaluate(() => window.__vt.preset().id)).toBe("mouse");
  await page.locator(".voice.more").click();
  await page.getByRole("button", { name: "Add from a code" }).click();
  await page.locator("#import-sheet textarea").fill("");
  await page.locator("#import-sheet textarea").pressSequentially("1 3");
  await expect(page.locator("#import-sheet textarea")).toHaveValue("1 3");
  expect(await page.evaluate(() => window.__vt.preset().id)).toBe("mouse");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("s");
  await expect(page.locator("#sounds-sheet")).toBeVisible();
});
