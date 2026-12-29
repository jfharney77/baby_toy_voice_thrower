import { test, expect } from "@playwright/test";
import { open, micOn, holdTalk, releaseTalk } from "./helpers.js";

test("the child lock leaves only Talk, and needs a two-second hold to open", async ({ page }) => {
  const errors = await open(page);
  await micOn(page);
  await page.locator("#lock-btn").click();
  await expect(page.locator("#lock-btn")).toHaveAttribute("aria-pressed", "true");
  const tap = async (sel) => {
    const b = await page.locator(sel).boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  };
  await tap('[data-voice="mouse"]');
  await tap("#settings-btn");
  await tap("#volume");
  await page.keyboard.press("3");
  expect(await page.evaluate(() => [window.__vt.preset().id, window.__vt.settings.volume, document.querySelectorAll("dialog").length])).toEqual(["normal", 0.35, 0]);
  await holdTalk(page);
  await releaseTalk(page);
  await page.locator("#lock-btn").click();
  await expect(page.locator("#lock-btn")).toHaveAttribute("aria-pressed", "true");
  const b = await page.locator("#lock-btn").boundingBox();
  await page.mouse.move(b.x + 20, b.y + 20);
  await page.mouse.down();
  await expect(page.locator("#lock-btn")).toHaveAttribute("aria-pressed", "false", { timeout: 4000 });
  await page.mouse.up();
  await expect(page.locator("#lock-btn")).toHaveAttribute("aria-pressed", "false");
  await page.locator('[data-voice="mouse"]').click();
  expect(await page.evaluate(() => window.__vt.preset().id)).toBe("mouse");
  expect(errors).toEqual([]);
});

test("the child lock is still on after a reload, and stays off once opened", async ({ page }) => {
  const errors = await open(page);
  await page.locator("#lock-btn").click();
  await page.reload();
  await page.waitForFunction(() => !!window.__vt);
  const lock = page.locator("#lock-btn");
  await expect(lock).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".toast")).toContainText("still on");
  expect(await page.evaluate(() => [...document.querySelectorAll("[inert]")].length)).toBeGreaterThan(5);
  await micOn(page); // Talk works
  await holdTalk(page);
  await releaseTalk(page);
  // A voice link waits for the padlock.
  const link = await page.evaluate(async () => (await import("/src/ui/share.js")).voiceLink({ ...window.__vt.library.get("fairy"), id: "x", name: "Pip" }));
  await page.evaluate((hash) => (location.hash = hash), new URL(link).hash);
  await page.waitForTimeout(200);
  await expect(page.locator("dialog")).toHaveCount(0);
  await lock.dispatchEvent("pointerdown");
  await expect(lock).toHaveAttribute("aria-pressed", "false", { timeout: 4000 });
  await lock.dispatchEvent("pointerup");
  await expect(page.locator("#shared-voice-sheet")).toContainText("Pip");
  await page.reload();
  await page.waitForFunction(() => !!window.__vt);
  await expect(lock).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("[inert]")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("quiet hours cap the volume while they last", async ({ page }) => {
  await open(page);
  await micOn(page);
  await page.locator("#volume").fill("0.7");
  await page.evaluate(() => (window.__vt.now = () => new Date(2026, 0, 5, 2, 0)));
  await page.locator("#settings-btn").click();
  await page.locator("#quiet-switch").click();
  await page.keyboard.press("Escape");
  const volume = () => page.evaluate(() => window.__vt.engine.output.volume);
  expect(await volume()).toBe(0.4);
  await expect(page.locator("#volume-note")).toContainText("Quiet hours until 07:00");
  await page.evaluate(() => {
    window.__vt.now = () => new Date(2026, 0, 5, 9, 0);
    window.__vt.checkQuiet();
  });
  expect(await volume()).toBe(0.7);
});

test("a note warns shortly before quiet hours begin", async ({ page }) => {
  await open(page, { settings: { setupDone: true, loudnessAsked: true, quietOn: true, volume: 0.6 } });
  const note = page.locator("#volume-note");
  const at = (h, m) => page.evaluate(([h, m]) => {
    window.__vt.now = () => new Date(2026, 0, 5, h, m);
    window.__vt.checkQuiet();
  }, [h, m]);
  await at(19, 0);
  await expect(note).toHaveText("");
  await at(19, 20);
  await expect(note).toHaveText("Quiet hours start at 19:30: the volume will drop to 40%.");
  await page.locator("#volume").fill("0.3");
  await expect(note).toHaveText("");
  await at(19, 30);
  await expect(note).toContainText("Quiet hours until 07:00");
});

test("settings say what quiet hours are doing, and flag hours that never start", async ({ page }) => {
  await open(page);
  await page.evaluate(() => (window.__vt.now = () => new Date(2026, 0, 5, 18, 0)));
  await page.locator("#settings-btn").click();
  const state = page.locator("#quiet-state");
  await expect(state).toBeHidden();
  await page.locator("#quiet-switch").click();
  await expect(state).toHaveText("Starts in 1 h 30 min, at 19:30.");
  await page.locator("#quiet-from").fill("17:00");
  await expect(state).toHaveText("Quiet now, until 07:00.");
  await page.locator("#quiet-to").fill("17:00");
  await expect(state).toContainText("never start");
  await expect(state).toHaveClass(/notice/);
  expect(await page.evaluate(() => window.__vt.volumeCap())).toBe(1);
});

test("hands-free set up under a cap switches off when the cap lifts", async ({ page }) => {
  await open(page);
  await micOn(page);
  await page.locator("#volume").fill("0.7");
  const on = await page.evaluate(() => {
    const vt = window.__vt;
    vt.settings.maxVolume = 0.3;
    vt.applyVolume();
    vt.handsFree.cal = { ok: true, threshold: 0.01, returnGain: 0, delaySec: 0.2, ...vt.handsFree.context() };
    const before = vt.handsFree.enable();
    vt.settings.maxVolume = 1;
    vt.applyVolume();
    return [before, vt.handsFree.enabled];
  });
  expect(on).toEqual([true, false]);
  await expect(page.locator("#banner-text")).toContainText("volume went up");
});

test("loud settings are marked", async ({ page }) => {
  await open(page);
  await page.locator("#volume").fill("0.8");
  await expect(page.locator("#volume-note")).toContainText("Loud");
  await page.locator("#volume").fill("0.7");
  await expect(page.locator("#volume-note")).toHaveText("");
});

test("the loudness check is offered once, after the third talk", async ({ page }) => {
  await open(page, { settings: { setupDone: true } });
  await micOn(page);
  for (let i = 0; i < 3; i++) {
    await expect(page.locator("#banner")).toBeHidden();
    await holdTalk(page);
    await releaseTalk(page);
  }
  await expect(page.locator("#banner-text")).toContainText("safe loudness");
  await page.locator("#banner-close").click();
  await holdTalk(page);
  await releaseTalk(page);
  await expect(page.locator("#banner")).toBeHidden();
  await page.locator("#settings-btn").click();
  await page.locator("#open-safety").click();
  await expect(page.locator("#safety-sheet")).toContainText("cot");
});
