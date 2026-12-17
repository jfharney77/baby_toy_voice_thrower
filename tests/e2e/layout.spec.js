import { test, expect } from "@playwright/test";
import { open, micOn } from "./helpers.js";

const onScreen = (page, sel) => page.evaluate((s) => {
  const r = document.querySelector(s).getBoundingClientRect();
  return r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
}, sel);

test("everything needed to talk fits on short and sideways screens", async ({ page }) => {
  await open(page);
  for (const [width, height] of [[360, 600], [820, 400], [667, 375], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    for (const sel of ["#talk", "#volume", "#handsfree"]) expect(await onScreen(page, sel), `${sel} at ${width}x${height}`).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("the voice strip fades where there is more, and shows the voice in use", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    for (const id of ["giant", "fairy"]) window.__vt.library.toggleFavourite(id);
    window.__vt.refresh();
  });
  const strip = page.locator("#voice-strip");
  await expect(strip).toHaveAttribute("data-more", "right");
  await page.evaluate(() => window.__vt.selectVoice("fairy"));
  const seen = await page.evaluate(() => {
    const a = document.querySelector("#voice-strip").getBoundingClientRect(), b = document.querySelector('[data-voice="fairy"]').getBoundingClientRect();
    return b.left >= a.left && b.right <= a.right;
  });
  expect(seen).toBe(true);
  await strip.evaluate((el) => (el.scrollLeft = 9999));
  await expect(strip).toHaveAttribute("data-more", "left");
});

test("the volume slider shows its value", async ({ page }) => {
  await open(page);
  await page.locator("#volume").fill("0.6");
  await expect(page.locator("#volume-out")).toHaveText("60%");
  expect(await page.locator("#volume").evaluate((el) => el.style.getPropertyValue("--fill"))).toBe("60%");
});

test("pulling the handle closes a sheet; a short pull does not", async ({ page }) => {
  await open(page);
  await page.locator("#settings-btn").click();
  const pull = async (dy) => {
    const b = await page.locator(".sheet-handle").boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + 8);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + 8 + dy, { steps: 4 });
    await page.mouse.up();
  };
  await pull(40);
  await expect(page.locator("#settings-sheet")).toBeVisible();
  expect(await page.locator("#settings-sheet").evaluate((d) => d.style.translate)).toBe("");
  await pull(140);
  await expect(page.locator("#settings-sheet")).toHaveCount(0);
});
