import { test, expect } from "@playwright/test";
import { open, micOn, holdTalk, releaseTalk, peakOver } from "./helpers.js";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
// Headless Chrome has no voices; this one notes whether the microphone was on when it spoke.
const init = () => {
  const synth = new EventTarget();
  Object.assign(synth, { speaking: false, pending: false, getVoices: () => [{ name: "Amy", lang: "en-US", localService: true, voiceURI: "amy" }], cancel() {}, speak() { window.__micAtSpeak = window.__vt.engine.micOn; } });
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
};
const mic = (page) => page.evaluate(() => window.__vt.engine.micOn);

test.describe("on an iPhone", () => {
  test.use({ userAgent: IPHONE });

  test("a sound or a typed line turns the microphone off first, and Talk turns it back on", async ({ page }) => {
    const errors = await open(page, { init });
    await micOn(page);
    await page.locator("#sounds-btn").click();
    await page.locator('[data-tab="animals"]').click();
    await page.locator('[data-sound="cow"]').click();
    expect(await mic(page)).toBe(false);
    expect(await peakOver(page, 400)).toBeGreaterThan(0.004);
    await page.keyboard.press("Escape");
    await expect(page.locator("#talk-label")).toHaveText("Turn on microphone");
    await micOn(page);
    await holdTalk(page);
    await releaseTalk(page);
    expect(await page.evaluate(() => window.__vt.say("Hello"))).toBe(null);
    expect(await page.evaluate(() => window.__micAtSpeak)).toBe(false);
    await micOn(page);
    await page.locator("#sounds-btn").click();
    await page.locator('[data-tab="songs"]').click();
    await page.locator("#play-all").click();
    expect(await mic(page)).toBe(false);
    expect(errors).toEqual([]);
  });

  test("the microphone stays on while hands-free, a remote speaker or Talk needs it", async ({ page }) => {
    await open(page);
    await micOn(page);
    const after = (setUp) => page.evaluate(async (setUp) => {
      const vt = window.__vt;
      const undo = new Function("vt", setUp)(vt);
      await vt.playSound("cow");
      undo();
      return vt.engine.micOn;
    }, setUp);
    expect(await after("vt.handsFree.enabled = true; return () => { vt.handsFree.enabled = false; };")).toBe(true);
    expect(await after("vt.remote.link = { state: 'connected' }; return () => { vt.remote.link = null; };")).toBe(true);
    expect(await after("vt.engine.setTalk(true); return () => vt.engine.setTalk(false);")).toBe(true);
    expect(await after("return () => {};")).toBe(false);
  });
});

test("elsewhere the microphone stays on", async ({ page }) => {
  await open(page, { init });
  await micOn(page);
  await page.evaluate(() => window.__vt.playSound("cow"));
  expect(await mic(page)).toBe(true);
  await page.evaluate(() => window.__vt.say("Hello"));
  expect(await mic(page)).toBe(true);
});
