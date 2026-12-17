import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { open, micOn, holdTalk, releaseTalk, peak } from "./helpers.js";

// The app in a subfolder, as on GitHub Pages, with a switch that publishes a new version.
async function host() {
  const state = { version: "one", hits: 0 };
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, "http://x").pathname.replace(/^\/toy\//, "") || "index.html";
    state.hits++;
    try {
      let data = await readFile(path);
      if (path === "sw.js") data = data.toString().replace(/const VERSION = ".*?"/, `const VERSION = "${state.version}"`);
      if (path === "index.html") data = data.toString().replace("<body>", `<body data-version="${state.version}">`);
      res.writeHead(200, { "content-type": types[extname(path)] || "text/plain", "cache-control": "no-store" }).end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { state, url: `http://127.0.0.1:${server.address().port}/toy/?test=1&sw=1`, close: () => new Promise((r) => server.close(r) && server.closeAllConnections()) };
}
const ready = (page) => page.waitForFunction(() => !!window.__vt);

test("after one visit it works offline, in a subfolder, and updates only when asked", async ({ page, context }) => {
  const h = await host();
  await page.addInitScript(() => localStorage.setItem("vt.settings.v1", '{"setupDone":true}'));
  await page.goto(h.url);
  await ready(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await ready(page);
  await micOn(page);
  await holdTalk(page);
  await expect.poll(() => peak(page)).toBeGreaterThan(0.01);
  await releaseTalk(page);
  await context.setOffline(false);

  h.state.version = "two";
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await expect(page.locator("#banner-text")).toContainText("new version");
  expect(await page.evaluate(() => document.body.dataset.version)).toBe("one");
  await page.locator("#banner-action").click();
  await page.waitForFunction(() => document.body.dataset.version === "two" && window.__vt);
  expect(await page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith("toy-voice-")))).toEqual(["toy-voice-two"]);
  await h.close();
});

test("Install is offered only when the browser can do it", async ({ page }) => {
  await open(page);
  await page.locator("#settings-btn").click();
  await expect(page.locator("#install-card")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true });
    e.prompt = async () => (window.__prompted = true);
    window.dispatchEvent(e);
  });
  await page.locator("#settings-btn").click();
  await page.locator("#install-btn").click();
  expect(await page.evaluate(() => window.__prompted)).toBe(true);
  await expect(page.locator("#install-card")).toBeHidden();
});

test("the screen stays awake while the microphone is on or something plays", async ({ page }) => {
  await open(page, { init: () => {
    window.__locks = 0;
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async () => {
      window.__locks++;
      const l = new EventTarget();
      l.release = async () => { window.__locks--; };
      return l;
    } } });
  } });
  const locks = () => page.evaluate(() => window.__locks);
  expect(await locks()).toBe(0);
  await micOn(page);
  await expect.poll(locks).toBe(1);
  await page.evaluate(() => window.__vt.setMicWanted(false));
  await expect.poll(locks).toBe(0);
  await page.evaluate(() => window.__vt.playSound("rain"));
  await expect.poll(locks).toBe(1);
  await page.evaluate(() => {
    window.__vt.settings.wakeLock = false;
    window.__vt.refresh();
  });
  await expect.poll(locks).toBe(0);
});
