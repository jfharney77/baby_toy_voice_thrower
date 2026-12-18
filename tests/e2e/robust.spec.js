import { test, expect } from "@playwright/test";
import { open, micOn } from "./helpers.js";

test("two tabs: the microphone moves, and settings follow", async ({ page, context }) => {
  await open(page);
  await micOn(page);
  const two = await context.newPage();
  await open(two);
  await micOn(two);
  await expect(page.locator("#mic-pill")).toHaveText("Mic off");
  await expect(page.locator("#banner-text")).toContainText("another tab");
  expect(await two.evaluate(() => window.__vt.engine.micOn)).toBe(true);
  await two.evaluate(() => window.__vt.selectVoice("bear"));
  await two.locator("#volume").fill("0.2");
  await expect(page.locator('#voice-strip [aria-checked="true"] .name')).toHaveText("Bear");
  await expect(page.locator("#volume-out")).toHaveText("20%");
});

test("a browser without the needed audio features is told before any tap", async ({ page }) => {
  await open(page, { init: () => { delete window.AudioWorkletNode; } });
  await expect(page.locator("#banner-text")).toContainText("cannot run the voice changer");
});

test("the welcome shows once, to new visitors only", async ({ page }) => {
  const errors = await open(page, { settings: {} });
  await expect(page.locator("#welcome-sheet .note")).toHaveCount(3);
  await page.getByRole("button", { name: "Safety notes" }).click();
  await expect(page.locator("#safety-sheet")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator("#welcome-start").click();
  // Saved by the tap itself, not only by the sheet's later close event.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("vt.settings.v1")).welcomed)).toBe(true);
  await page.reload();
  await page.waitForFunction(() => !!window.__vt);
  await expect(page.locator("#welcome-sheet")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a speaker that drops out is reported", async ({ page }) => {
  await open(page, { init: () => {
    window.__outs = ["Phone", "Toy BT"];
    const real = navigator.mediaDevices.enumerateDevices.bind(navigator.mediaDevices);
    navigator.mediaDevices.enumerateDevices = async () => [...(await real()).filter((d) => d.kind !== "audiooutput"), ...window.__outs.map((label) => ({ kind: "audiooutput", label, deviceId: label }))];
  } });
  await micOn(page);
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    window.__outs = ["Phone"];
    navigator.mediaDevices.dispatchEvent(new Event("devicechange"));
  });
  await expect(page.locator("#banner-text")).toContainText("Toy BT disconnected");
});

test("unexpected errors show one message", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    setTimeout(() => { throw new Error("boom"); }, 0);
    Promise.reject(new Error("bang"));
  });
  await expect(page.locator("#banner-text")).toContainText("Something went wrong");
  await page.locator("#banner-close").click();
  await page.evaluate(() => { Promise.reject(new Error("again")); });
  await page.waitForTimeout(150);
  await expect(page.locator("#banner")).toBeHidden();
});
