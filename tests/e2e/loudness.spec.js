import { test, expect } from "@playwright/test";
import { open, micOn, holdTalk, releaseTalk } from "./helpers.js";

const addBunny = (page) => page.evaluate(() => {
  const vt = window.__vt;
  vt.selectToy(vt.toys.add({ name: "Bunny", emoji: "🐰", voiceId: "mouse", volume: 0.2 }).id);
});
const talk = async (page) => {
  await holdTalk(page);
  await releaseTalk(page);
};

test("the loudness check is done once for each toy", async ({ page }) => {
  const errors = await open(page);
  await page.locator("#settings-btn").click();
  await page.locator("#open-loudness").click();
  await expect(page.locator("#loudness-toy")).toHaveCount(0);
  await page.getByRole("button", { name: "That sounds right" }).click();
  await expect(page.locator('[data-when="loudnessAt"]')).toHaveText("Done today");
  await page.keyboard.press("Escape");
  await addBunny(page);
  await page.locator("#settings-btn").click();
  await expect(page.locator('[data-when="loudnessAt"]')).toHaveText("Bunny: not done yet");
  await page.locator("#open-toys").click();
  await expect(page.locator('[data-toy-check="toy-1"]')).toHaveText("Loudness check: done today.");
  await expect(page.locator('[data-toy-check="toy-2"]')).toHaveText("Loudness check: not done yet.");
  await page.keyboard.press("Escape");
  await page.locator("#open-loudness").click();
  await expect(page.locator("#loudness-toy")).toContainText("Bunny");
  await page.getByRole("button", { name: "That sounds right" }).click();
  await expect(page.locator('[data-when="loudnessAt"]')).toHaveText("Bunny: done today");
  expect(errors).toEqual([]);
});

test("a second toy gets its own reminder, which follows the toy in use until it is answered", async ({ page }) => {
  await open(page);
  await micOn(page);
  await addBunny(page);
  for (let i = 0; i < 3; i++) {
    await expect(page.locator("#banner")).toBeHidden();
    await talk(page);
  }
  const text = page.locator("#banner-text");
  await expect(text).toContainText("Bunny sits close");
  // The first toy was asked about long ago, so the message goes with Bunny.
  await page.locator('[data-toy="toy-1"]').click();
  await expect(page.locator("#banner")).toBeHidden();
  await page.locator('[data-toy="toy-2"]').click();
  await expect(text).toContainText("Bunny sits close");
  // Another message covers it; it comes back after a talk, and after a reload.
  await page.evaluate(() => {
    window.__vt.banner("Something else.");
    window.__vt.clearBanner();
  });
  await talk(page);
  await expect(text).toContainText("Bunny sits close");
  await page.reload();
  await expect(text).toContainText("Bunny sits close");
  // Opening the check without finishing it is not an answer. Finishing it is.
  await page.locator("#banner-action").click();
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => window.__vt.toys.active.askIn)).toBe(0);
  await page.evaluate(() => window.__vt.askLoudness());
  await page.locator("#banner-action").click();
  await page.getByRole("button", { name: "That sounds right" }).click();
  await expect(page.locator("#banner")).toBeHidden();
  expect(await page.evaluate(() => window.__vt.toys.toys.map((t) => [t.loudnessAt > 0, t.askIn]))).toEqual([[false, null], [true, null]]);
});

test("a check from an older version stays with a single toy and is asked again for several", async ({ page }) => {
  const settings = { setupDone: true, loudnessDone: true, loudnessAt: Date.now() - 1000 };
  await open(page, { settings });
  await page.locator("#settings-btn").click();
  await expect(page.locator('[data-when="loudnessAt"]')).toHaveText("Done today");
  await page.evaluate((s) => {
    const toy = (id) => ({ id, name: id, emoji: "🧸", voiceId: "bear", volume: 0.3 });
    localStorage.setItem("vt.settings.v1", JSON.stringify(s));
    localStorage.setItem("vt.profiles.v1", JSON.stringify({ version: 1, active: "a", toys: [toy("a"), toy("b")] }));
  }, settings);
  await page.reload();
  await page.locator("#settings-btn").click();
  await expect(page.locator('[data-when="loudnessAt"]')).toHaveText("a: not done yet");
});

test("a backup asks for the check again on another phone, for each toy, and not on its own", async ({ page, browser }) => {
  page.on("dialog", (d) => d.accept());
  await open(page);
  await addBunny(page);
  await page.evaluate(() => window.__vt.toys.toys.forEach((t) => window.__vt.toys.update(t.id, { loudnessAt: Date.now(), askIn: null })));
  await page.locator("#settings-btn").click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#backup-save").click()]);
  const file = await download.path();
  await page.locator("#backup-file").setInputFiles(file);
  await expect(page.locator(".toast")).toHaveText("Backup restored.");
  await expect(page.locator('[data-when="loudnessAt"]')).toHaveText("Bunny: done today");

  // Another browser profile stands in for another phone. Its own check was done.
  const other = await browser.newContext({ viewport: { width: 400, height: 820 }, reducedMotion: "reduce" });
  const phone = await other.newPage();
  phone.on("dialog", (d) => d.accept());
  await open(phone, { settings: { setupDone: true, loudnessDone: true, loudnessAt: Date.now() } });
  await phone.locator("#settings-btn").click();
  await expect(phone.locator('[data-when="loudnessAt"]')).toHaveText("Done today");
  await phone.locator("#backup-file").setInputFiles(file);
  await expect(phone.locator(".toast")).toContainText("Set a safe loudness again");
  await expect(phone.locator('[data-when="loudnessAt"]')).toHaveText("Bunny: not done yet");
  await phone.locator(".toast button").click();
  await expect(phone.locator("#loudness-toy")).toContainText("Bunny");
  await phone.getByRole("button", { name: "That sounds right" }).click();
  await expect(phone.locator('[data-when="loudnessAt"]')).toHaveText("Bunny: done today");
  await phone.keyboard.press("Escape");
  await expect(phone.locator("#banner")).toBeHidden();

  // The other toy is asked about when it is picked, and again after a reload.
  await phone.locator('[data-toy="toy-1"]').click();
  await expect(phone.locator("#banner-text")).toContainText("My toy sits close");
  await phone.reload();
  await expect(phone.locator("#banner-text")).toContainText("My toy sits close");
  await phone.locator("#banner-close").click();
  await phone.reload();
  await phone.waitForFunction(() => !!window.__vt);
  await expect(phone.locator("#banner")).toBeHidden();
  await other.close();
});
