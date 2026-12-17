import { test, expect } from "@playwright/test";
import { open, micOn, peakOver, CEILING } from "./helpers.js";

const live = (page, path = "shifter.pitchRatio") => page.evaluate((p) => p.split(".").reduce((o, k) => o && o[k], window.__vt.engine.preset), path);
async function openDesigner(page, from = "normal") {
  await page.evaluate((id) => window.__vt.selectVoice(id), from);
  await page.locator(".voice.more").click();
  await page.locator("#voices-sheet .pill.primary").click();
}

test("the pad and the sliders move together", async ({ page }) => {
  const errors = await open(page);
  await openDesigner(page);
  const pad = page.locator("#pitch-pad");
  await pad.scrollIntoViewIfNeeded();
  const b = await pad.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.8, b.y + b.height * 0.2, { steps: 3 });
  await page.mouse.up();
  const pitch = await live(page);
  expect(pitch).toBeGreaterThan(1.4);
  expect(await live(page, "shifter.formantRatio")).toBeGreaterThan(1.4);
  await expect(page.locator('[data-field="shifter.pitchRatio"]')).toHaveValue(String(pitch));
  await pad.focus();
  await page.keyboard.press("ArrowLeft");
  expect(await live(page)).toBeLessThan(pitch);
  await page.locator('[data-field="shifter.pitchRatio"]').fill("0.5");
  expect(await page.locator(".pad-dot").evaluate((d) => d.style.left)).toBe("0%");
  expect(errors).toEqual([]);
});

test("undo, redo and reset step through changes", async ({ page }) => {
  await open(page);
  await openDesigner(page);
  await expect(page.locator("#designer-undo")).toBeDisabled();
  await page.locator('[data-field="shifter.pitchRatio"]').fill("1.5");
  await page.locator('[data-stage="ring"]').check();
  await page.locator("#designer-undo").click();
  expect([await live(page), await live(page, "ring")]).toEqual([1.5, null]);
  await page.locator("#designer-undo").click();
  expect(await live(page)).toBe(1);
  await page.locator("#designer-redo").click();
  expect(await live(page)).toBe(1.5);
  await page.locator('[data-field="shifter.pitchRatio"]').fill("0.7");
  await expect(page.locator("#designer-redo")).toBeDisabled();
  await page.getByRole("button", { name: "Reset" }).click();
  expect(await live(page)).toBe(1);
  await page.locator("#designer-undo").click();
  expect(await live(page)).toBe(0.7);
});

test("holding compare plays the original, and letting go returns the draft", async ({ page }) => {
  await open(page);
  await openDesigner(page, "bear");
  await page.locator('[data-field="shifter.pitchRatio"]').fill("1.9");
  const b = await page.locator("#designer-compare").boundingBox();
  await page.mouse.move(b.x + 20, b.y + 20);
  await page.mouse.down();
  expect(await live(page)).toBe(0.72);
  await page.mouse.up();
  expect(await live(page)).toBe(1.9);
});

test("voice loudness raises the output but never past the ceiling", async ({ page }) => {
  await open(page);
  await micOn(page);
  await openDesigner(page);
  await page.evaluate(() => window.__vt.engine.setTalk(true));
  const level = async (db) => {
    await page.locator('[data-field="gainDb"]').fill(String(db));
    await page.waitForTimeout(300);
    return peakOver(page, 300);
  };
  const low = await level(-6), high = await level(6);
  expect(high).toBeGreaterThan(low * 2);
  await page.evaluate(() => window.__vt.engine.setVolume(1));
  expect(await level(12)).toBeLessThanOrEqual(CEILING + 1e-6);
});

test("effects that are off take one line; those in use fold", async ({ page }) => {
  await open(page);
  await openDesigner(page, "robot");
  await expect(page.locator('[data-field="space.mix"]')).toHaveCount(0);
  await expect(page.locator('[data-field="ring.hz"]')).toBeVisible();
  await page.locator('[data-fold="ring"]').click();
  await expect(page.locator('[data-field="ring.hz"]')).toHaveCount(0);
  expect(await live(page, "ring.hz")).toBe(55);
  await page.locator('[data-stage="space"]').check();
  await expect(page.locator('[data-field="space.mix"]')).toBeVisible();
});
