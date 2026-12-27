import { test, expect } from "@playwright/test";
import { open } from "./helpers.js";

const ways = {
  "its button": (page) => page.locator("#try-sheet .icon-btn").click(),
  Escape: (page) => page.keyboard.press("Escape"),
  "a tap outside it": (page) => page.mouse.click(200, 10),
};

test("a sheet closes the same way by button, Escape and backdrop", async ({ page }) => {
  await open(page);
  await page.evaluate(async () => {
    const { h, openSheet } = await import("/src/ui/dom.js");
    window.__closed = 0;
    document.body.prepend(h("button", { id: "try-open", type: "button", text: "Try", onclick: () =>
      openSheet("Try", [h("p", { text: "Hello" })], { id: "try-sheet", onClose: () => window.__closed++ }) }));
  });
  let times = 0;
  for (const [name, close] of Object.entries(ways)) {
    await page.locator("#try-open").click();
    await expect(page.locator("#try-sheet"), name).toBeVisible();
    await close(page);
    await expect(page.locator("#try-sheet"), name).toHaveCount(0);
    expect(await page.evaluate(() => window.__closed), name).toBe(++times);
    await expect(page.locator("#try-open"), name).toBeFocused();
  }
});

test("a sheet opened the moment another closes takes its place", async ({ page }) => {
  await open(page);
  const now = await page.evaluate(async () => {
    const { openSheet } = await import("/src/ui/dom.js");
    const { toast } = await import("/src/ui/toast.js");
    window.__closed = [];
    const make = (title, id) => openSheet(title, [], { id, onClose: () => window.__closed.push(title) });
    make("Under", "under-sheet");
    const first = make("First", "try-sheet");
    toast("Still here");
    first.close();
    make("Second", "try-sheet");
    return [...document.querySelectorAll("dialog.sheet")].map((d) => [d.id, d.open, d.querySelector("h2").textContent]);
  });
  expect(now).toEqual([["under-sheet", true, "Under"], ["try-sheet", true, "Second"]]);
  await expect(page.locator("#try-sheet .toast")).toHaveText("Still here");
  await expect.poll(() => page.evaluate(() => window.__closed)).toEqual(["First"]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#try-sheet")).toHaveCount(0);
  await expect(page.locator("#under-sheet")).toBeVisible();
  expect(await page.evaluate(() => window.__closed)).toEqual(["First", "Second"]);
});
