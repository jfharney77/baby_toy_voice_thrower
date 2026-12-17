import { test, expect } from "@playwright/test";
import { open } from "./helpers.js";

const cards = (page) => page.locator("#voices-sheet .grid .voice");

test("search, filters, and copying a voice", async ({ page }) => {
  const errors = await open(page);
  await page.locator(".voice.more").click();
  await page.locator("#voice-search").fill("kitten");
  await expect(cards(page)).toHaveCount(1);
  await page.locator("#voice-search").fill("zzz");
  await expect(page.locator("#voices-sheet")).toContainText("No voice matches");
  await page.locator("#voice-search").fill("");
  await page.locator('#voices-sheet [data-value="mine"]').click();
  await expect(page.locator("#voices-sheet")).toContainText("not made a voice yet");

  await page.locator("#first-voice").click();
  await page.locator("#designer-sheet .pill.primary").click();
  await expect(cards(page)).toHaveCount(1);
  await page.locator("#voice-copy").click();
  await page.locator('[data-field="shifter.pitchRatio"]').fill("1.9");
  await page.locator("#designer-sheet .pill.primary").click();
  await expect(cards(page)).toHaveCount(2);
  expect(await page.evaluate(() => window.__vt.library.custom.map((p) => [p.name, p.shifter.pitchRatio]))).toEqual([["My Normal", 1], ["My Normal copy", 1.9]]);
  expect(errors).toEqual([]);
});

test("starred voices can be rearranged", async ({ page }) => {
  await open(page);
  await page.locator(".voice.more").click();
  await page.locator("#voice-arrange").click();
  await page.getByRole("button", { name: "Move Bear earlier" }).click();
  await page.reload();
  await page.waitForFunction(() => !!window.__vt);
  await expect(page.locator("#voice-strip [role=radio] .name")).toHaveText(["Normal", "Bear", "Mouse", "Robot"]);
});

test("Surprise always changes the voice", async ({ page }) => {
  await open(page);
  const changed = await page.evaluate(() => {
    let ok = true, last = window.__vt.preset().id;
    for (let i = 0; i < 60; i++) {
      document.querySelector("#surprise").click();
      const id = window.__vt.preset().id;
      ok &&= id !== last;
      last = id;
    }
    return ok;
  });
  expect(changed).toBe(true);
});
