import { test, expect } from "@playwright/test";
import { open, micOn, holdTalk, releaseTalk } from "./helpers.js";

const level = (page) => page.evaluate(() => parseFloat(getComputedStyle(document.querySelector("#talk")).getPropertyValue("--level")));
const css = (page, sel, prop) => page.evaluate(([s, p]) => getComputedStyle(document.querySelector(s))[p], [sel, prop]);

test("the arc, ripple and character respond to talking and rest afterwards", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  await micOn(page);
  expect(await level(page)).toBe(0);
  expect(await css(page, ".ripple", "animationName")).toBe("none");
  await holdTalk(page);
  await expect.poll(() => level(page)).toBeGreaterThan(0.2);
  expect(await css(page, ".ripple", "animationName")).toBe("ripple");
  expect(await css(page, "#talk-emoji", "transform")).not.toBe("matrix(1, 0, 0, 1, 0, 0)");
  await releaseTalk(page);
  await expect.poll(() => level(page)).toBe(0);
  expect(await css(page, "#talk-emoji", "transform")).toBe("matrix(1, 0, 0, 1, 0, 0)");
});

test("reduced motion leaves the ripple and character still", async ({ page }) => {
  await open(page);
  await micOn(page);
  await holdTalk(page);
  await expect.poll(() => level(page)).toBeGreaterThan(0.2);
  expect(await css(page, ".ripple", "animationName")).toBe("none");
  expect(await css(page, "#talk-emoji", "transform")).toBe("none");
  await releaseTalk(page);
});

test("the microphone light says off, ready and live", async ({ page }) => {
  await open(page);
  await expect(page.locator("#mic-pill")).toHaveText("Mic off");
  await micOn(page);
  await expect(page.locator("#mic-pill")).toHaveText("Mic ready");
  await holdTalk(page);
  await expect(page.locator("#mic-pill")).toHaveText("Mic live");
  await releaseTalk(page);
  await page.evaluate(() => window.__vt.engine.mic.track.dispatchEvent(new Event("ended")));
  await expect(page.locator("#mic-pill")).toHaveText("Mic off");
});

test("the wave moves while sound leaves the app and stops after", async ({ page }) => {
  await open(page);
  await page.locator("#sounds-btn").click();
  await page.locator('[data-sound="cow"]').click();
  await expect(page.locator("#wave")).toHaveAttribute("data-active", "true");
  expect(await page.evaluate(() => {
    const c = document.querySelector("#wave");
    return c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v) => v > 0);
  })).toBe(true);
  await expect(page.locator("#wave")).toHaveAttribute("data-active", "false", { timeout: 4500 });
});
