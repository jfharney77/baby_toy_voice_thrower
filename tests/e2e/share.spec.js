import { test, expect } from "@playwright/test";
import { open } from "./helpers.js";

const makeVoice = async (page) => {
  await page.locator(".voice.more").click();
  await page.locator("#voices-sheet .pill.primary").click();
  await page.locator("#designer-sheet .pill.primary").click();
};

test("deleting a voice can be undone", async ({ page }) => {
  await open(page);
  await makeVoice(page);
  await page.locator("#voices-sheet .pill.primary").click();
  await page.getByRole("button", { name: "Delete" }).click();
  expect(await page.evaluate(() => window.__vt.library.custom.length)).toBe(0);
  await expect(page.locator(".toast")).toContainText("was deleted");
  await page.locator(".toast button").click();
  expect(await page.evaluate(() => [window.__vt.library.custom.length, window.__vt.preset().name])).toEqual([1, "My Normal"]);
  await expect(page.locator(".toast")).toHaveCount(0);
});

test("messages replace each other, survive a closing sheet, and clear themselves", async ({ page }) => {
  await open(page);
  await page.locator("#settings-btn").click();
  await page.evaluate(async () => {
    const { toast } = await import("/src/ui/toast.js");
    toast("One");
    toast("Two", { ms: 1500 });
  });
  await expect(page.locator(".toast")).toHaveText("Two");
  await page.keyboard.press("Escape");
  await expect(page.locator("body > .toast")).toHaveText("Two");
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 3000 });
});

test("a shared voice link offers the voice, adds it, and leaves a clean address", async ({ page }) => {
  await open(page, { init: () => {
    navigator.share = async (d) => { window.__shared = d; };
  } });
  await page.locator(".voice.more").click();
  await page.locator("#voices-sheet .pill.primary").click();
  await page.locator("#designer-share").click();
  const url = await (await page.waitForFunction(() => window.__shared && window.__shared.url)).jsonValue();
  expect(url).toContain("#voice=");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.evaluate((h) => (location.hash = h), new URL(url).hash);
  await expect(page.locator("#shared-voice-sheet")).toContainText("My Normal");
  expect(await page.evaluate(() => location.hash)).toBe("");
  await page.locator("#shared-voice-sheet .pill.primary").click();
  expect(await page.evaluate(() => window.__vt.library.custom.length)).toBe(1);
  await page.evaluate(() => (location.hash = "#voice=VT1:rubbish"));
  await expect(page.locator("#shared-voice-sheet")).toContainText("damaged");
});

test("a backup saved here loads again; a bad file changes nothing", async ({ page }) => {
  const asked = [];
  page.on("dialog", (d) => {
    asked.push(d.message());
    d.accept();
  });
  await open(page);
  await makeVoice(page);
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.__vt.phrases.replace({ list: ["Night night"], name: "Robin" }));
  await page.locator("#settings-btn").click();
  await expect(page.locator("#data-card")).toContainText("child's name, it is in the file");
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#backup-save").click()]);
  expect(download.suggestedFilename()).toMatch(/^toy-voice-backup-\d{4}-\d\d-\d\d\.json$/);
  const path = await download.path();
  await page.evaluate(() => {
    window.__vt.library.remove(window.__vt.library.custom[0].id);
    window.__vt.selectVoice("bear");
    window.__vt.phrases.replace({ list: [], name: "" });
  });
  await page.locator("#backup-file").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(page.locator(".toast")).toContainText("not a Toy Voice backup");
  expect(await page.evaluate(() => window.__vt.library.custom.length)).toBe(0);
  await page.locator("#backup-file").setInputFiles(path);
  await expect(page.locator(".toast")).toContainText("restored");
  expect(asked).toHaveLength(1);
  expect(asked[0]).toContain("This backup has 1 voice of your own and 1 toy.");
  expect(asked[0]).toContain("now: 0 voices of your own");
  expect(await page.evaluate(() => [window.__vt.library.custom.length, window.__vt.preset().name])).toEqual([1, "My Normal"]);
  expect(await page.evaluate(() => [window.__vt.phrases.list, window.__vt.phrases.name])).toEqual([["Night night"], "Robin"]);
});

test("a voice link can be pasted where a code goes", async ({ page }) => {
  await open(page);
  const link = await page.evaluate(async () => {
    const { voiceLink } = await import("/src/ui/share.js");
    return voiceLink({ ...window.__vt.library.get("fairy"), id: "x", name: "Pip" });
  });
  await page.locator(".voice.more").click();
  await page.getByRole("button", { name: "Add from a code or link" }).click();
  await page.locator("#import-sheet textarea").fill(`Listen: ${link}`);
  await page.locator("#import-sheet .pill.primary").click();
  await expect(page.locator("#import-sheet")).toHaveCount(0);
  expect(await page.evaluate(() => window.__vt.preset().name)).toBe("Pip");
});

test("a voice that arrives twice is used, not added again", async ({ page }) => {
  await open(page);
  const link = await page.evaluate(async () => {
    const { voiceLink } = await import("/src/ui/share.js");
    return voiceLink({ ...window.__vt.library.get("fairy"), id: "x", name: "Pip" });
  });
  const sheet = page.locator("#shared-voice-sheet");
  const follow = () => page.evaluate((h) => (location.hash = h), new URL(link).hash);
  await follow();
  await sheet.getByRole("button", { name: "Add voice" }).click();
  await page.evaluate(() => window.__vt.selectVoice("bear"));
  await follow();
  await expect(sheet).toContainText("You already have this voice");
  await sheet.getByRole("button", { name: "Use it" }).click();
  const now = () => page.evaluate(() => [window.__vt.library.custom.length, window.__vt.preset().name]);
  expect(await now()).toEqual([1, "Pip"]);
  await page.evaluate(() => window.__vt.selectVoice("bear"));
  await page.locator(".voice.more").click();
  await page.getByRole("button", { name: "Add from a code or link" }).click();
  await page.locator("#import-sheet textarea").fill(link);
  await page.locator("#import-sheet .pill.primary").click();
  await expect(page.locator(".toast")).toContainText("already have Pip");
  expect(await now()).toEqual([1, "Pip"]);
});
