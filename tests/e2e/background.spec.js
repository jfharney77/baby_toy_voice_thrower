import { test, expect } from "@playwright/test";
import { open, micOn, peakOver } from "./helpers.js";

const setHidden = (page, on) => page.evaluate((on) => {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => on });
  document.dispatchEvent(new Event("visibilitychange"));
}, on);
const state = (page) => page.evaluate(() => {
  const { ctx, output, micOn } = window.__vt.engine;
  return { ctx: ctx.state, micOn, direct: Math.round(output.local.gain.value), carried: output.carrier ? Math.round(output.carrier.gain.gain.value) : 0 };
});

test("a calm sound carries on with the screen off, by one route at a time, with the microphone off", async ({ page }) => {
  const errors = await open(page);
  await micOn(page);
  await page.evaluate(() => window.__vt.playSound("rain"));
  await page.waitForFunction(() => window.__vt.engine.output.carrier && !window.__vt.engine.output.carrier.el.paused);
  await expect.poll(() => state(page)).toEqual({ ctx: "running", micOn: true, direct: 1, carried: 0 });
  await setHidden(page, true);
  await expect.poll(() => state(page)).toEqual({ ctx: "running", micOn: false, direct: 0, carried: 1 });
  expect(await peakOver(page, 300)).toBeGreaterThan(0.004);
  // If the element is stopped, the direct way takes over.
  await page.evaluate(() => window.__vt.engine.output.carrier.el.pause());
  await expect.poll(() => state(page)).toMatchObject({ direct: 1, carried: 0 });
  await setHidden(page, false);
  await expect.poll(() => state(page)).toEqual({ ctx: "running", micOn: true, direct: 1, carried: 0 });
  // Stopped from the lock screen: everything rests.
  await setHidden(page, true);
  await page.evaluate(() => window.__vt.soundboard.stopAll());
  await expect.poll(() => state(page)).toMatchObject({ ctx: "suspended" });
  expect(errors).toEqual([]);
});

test("songs stop when the app is left, and a remote speaker gets no second copy here", async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__vt.playSound("twinkle"));
  await page.waitForFunction(() => window.__vt.soundboard.anyPlaying);
  await setHidden(page, true);
  await expect.poll(() => state(page)).toMatchObject({ ctx: "suspended" });
  await setHidden(page, false);
  await page.evaluate(() => window.__vt.playSound("rain"));
  await page.waitForFunction(() => window.__vt.soundboard.calm);
  await page.evaluate(() => window.__vt.engine.output.setLocal(false)); // as the remote speaker does
  await setHidden(page, true);
  await expect.poll(() => state(page)).toMatchObject({ ctx: "running", direct: 0, carried: 0 });
});

test("the sleep timer and quiet hours hold on the audio clock while the page is hidden", async ({ page }) => {
  await open(page, { settings: { setupDone: true, loudnessAsked: true, volume: 0.8, quietOn: true, quietMax: 0.2, quietFrom: "19:30" } });
  // Two seconds before quiet hours, by a clock that then stands still, as a frozen page's would.
  await page.evaluate(() => (window.__vt.now = () => new Date(2026, 0, 5, 19, 29, 58)));
  await page.evaluate(() => window.__vt.playSound("rain"));
  await page.waitForFunction(() => window.__vt.soundboard.calm);
  await page.waitForTimeout(300);
  const gain = () => page.evaluate(() => window.__vt.engine.output.master.gain.value);
  const before = await gain();
  await setHidden(page, true);
  await page.waitForTimeout(1000);
  expect(await gain()).toBeCloseTo(before, 3);
  await expect.poll(gain, { timeout: 5000 }).toBeLessThan(0.08); // 20% is about 0.063
  await setHidden(page, false);

  await page.evaluate(() => {
    const b = window.__vt.soundboard;
    b.setSleep(2 / 60);
    clearInterval(b.sleep.timer); // the page's own timer never fires
  });
  await setHidden(page, true);
  await page.waitForTimeout(2300);
  expect(await peakOver(page, 200)).toBe(0);
  expect(await page.evaluate(() => !!window.__vt.soundboard.calm)).toBe(true);
  await setHidden(page, false);
  expect(await page.evaluate(() => [window.__vt.soundboard.calm, window.__vt.soundboard.sleep])).toEqual([null, null]);
  expect(await peakOver(page, 400)).toBe(0);
});

test("on an iPhone the calm tab says what the phone may do", async ({ browser }) => {
  for (const [userAgent, text] of [["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", "may stop them"], [undefined, "carry on with the screen off"]]) {
    const context = await browser.newContext({ userAgent });
    const page = await context.newPage();
    await open(page);
    await page.locator("#sounds-btn").click();
    await page.locator('[data-tab="calm"]').click();
    await expect(page.locator("#calm-note")).toContainText(text);
    await context.close();
  }
});
