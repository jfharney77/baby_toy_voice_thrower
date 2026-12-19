import { test, expect } from "@playwright/test";
import { open, micOn } from "./helpers.js";

test("two toys keep their own voice and volume", async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => window.__vt.selectVoice("bear"));
  await expect(page.locator("#toys")).toBeHidden();
  await page.locator("#settings-btn").click();
  await page.locator("#open-toys").click();
  await page.locator("#toy-add").click();
  await page.locator('[data-toy-name="toy-2"]').fill("Bunny");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-toy="toy-2"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-voice="mouse"]').click();
  await page.locator("#volume").fill("0.6");
  await page.locator('[data-toy="toy-1"]').click();
  await expect(page.locator("#volume")).toHaveValue("0.35");
  expect(await page.evaluate(() => window.__vt.preset().id)).toBe("bear");
  await page.reload();
  await page.waitForFunction(() => !!window.__vt);
  await page.locator('[data-toy="toy-2"]').click();
  await expect(page.locator("#volume")).toHaveValue("0.6");
  await expect(page.locator('[data-toy="toy-2"]')).toContainText("Bunny");
  expect(await page.evaluate(() => window.__vt.preset().id)).toBe("mouse");

  await page.locator("#settings-btn").click();
  await page.locator("#open-toys").click();
  await page.locator('[data-delete-toy="toy-2"]').click();
  expect(await page.evaluate(() => [window.__vt.preset().id, window.__vt.settings.volume])).toEqual(["bear", 0.35]);
  await expect(page.locator("[data-delete-toy]")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("nothing gets past the highest volume", async ({ page }) => {
  await open(page);
  await micOn(page);
  await page.locator("#volume").fill("0.9");
  await page.locator("#settings-btn").click();
  await page.locator("#max-volume").fill("0.5");
  const now = () => page.evaluate(() => window.__vt.engine.output.volume);
  expect(await now()).toBe(0.5);
  await page.evaluate(() => window.__vt.engine.setVolume(1));
  expect(await now()).toBe(0.5);
  await page.evaluate(() => {
    window.__vt.toys.update("toy-1", { volume: 1 });
    window.__vt.selectToy("toy-1");
  });
  expect(await now()).toBe(0.5);
  await expect(page.locator("#volume-out")).toHaveText("50%");
});

test("switching to a louder toy raises the volume gradually", async ({ page }) => {
  await open(page);
  await micOn(page);
  const gains = await page.evaluate(async () => {
    const vt = window.__vt, gain = vt.engine.output.master.gain;
    vt.settings.volume = 0;
    vt.applyVolume();
    await new Promise((r) => setTimeout(r, 300));
    vt.toys.update("toy-1", { volume: 1 });
    vt.selectToy("toy-1");
    const seen = [];
    for (let i = 0; i < 16; i++) {
      seen.push(gain.value);
      await new Promise((r) => setTimeout(r, 50));
    }
    return seen;
  });
  expect(gains[1]).toBeLessThan(0.6);
  expect(gains.at(-1)).toBeGreaterThan(0.9);
});

test("deleting a toy can be undone, and it comes back in use with its voice and volume", async ({ page }) => {
  const errors = await open(page);
  await page.locator("#volume").fill("0.3");
  await page.evaluate(() => {
    const vt = window.__vt;
    const toy = vt.toys.add({ name: "Bun", emoji: "🐰", voiceId: "mouse", volume: 0.5 });
    vt.selectToy(toy.id);
  });
  await page.locator("#settings-btn").click();
  await page.locator("#open-toys").click();
  await page.locator('[data-delete-toy="toy-2"]').click();
  expect(await page.evaluate(() => [window.__vt.toys.toys.length, window.__vt.toys.activeId, window.__vt.settings.volume])).toEqual([1, "toy-1", 0.3]);
  await page.locator(".toast button", { hasText: "Undo" }).click();
  expect(await page.evaluate(() => [window.__vt.toys.toys.map((t) => t.name), window.__vt.toys.activeId, window.__vt.settings.volume, window.__vt.settings.voiceId])).toEqual([["My toy", "Bun"], "toy-2", 0.5, "mouse"]);
  await expect(page.locator('[data-toy-name="toy-2"]')).toHaveValue("Bun");
  expect(errors).toEqual([]);
});

test("a toy added after one was deleted does not reuse a name in use", async ({ page }) => {
  await open(page);
  await page.locator("#settings-btn").click();
  await page.locator("#open-toys").click();
  await page.locator("#toy-add").click();
  await page.locator("#toy-add").click();
  await page.locator('[data-delete-toy="toy-2"]').click();
  await page.locator("#toy-add").click();
  expect(await page.evaluate(() => window.__vt.toys.toys.map((t) => t.name))).toEqual(["My toy", "Toy 3", "Toy 4"]);
});
