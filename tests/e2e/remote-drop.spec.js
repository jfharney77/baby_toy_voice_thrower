import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { micOn } from "./helpers.js";

// The pairing service is only needed to make the sound link. These tests run
// their own copy of it, so they can stop and restart it while two pages talk.

const PORT = 8125;
const BASE = `http://localhost:${PORT}`;
const SERVE = fileURLToPath(new URL("../../scripts/serve.js", import.meta.url));

let server = null;

async function startService() {
  server = spawn(process.execPath, [SERVE, String(PORT)], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((resolve, reject) => {
    server.stdout.on("data", (d) => String(d).includes("running") && resolve());
    server.on("exit", () => reject(new Error("pairing service did not start")));
  });
}

async function stopService() {
  if (!server) return;
  const s = server;
  server = null;
  const gone = new Promise((r) => s.on("exit", r));
  s.kill("SIGKILL");
  await gone;
}

test.beforeEach(startService);
test.afterEach(stopService);

const received = (page) => page.evaluate(async () => {
  const pc = window.__vtSpeaker.link.pc;
  if (!pc) return 0;
  let energy = 0;
  (await pc.getStats()).forEach((s) => {
    if (s.type === "inbound-rtp" && s.kind === "audio") energy = s.totalAudioEnergy || 0;
  });
  return energy;
});

// Sound arriving at the speaker page now: energy gained over a short wait.
async function arriving(speaker, ms = 800) {
  const a = await received(speaker);
  await speaker.waitForTimeout(ms);
  return (await received(speaker)) - a;
}

async function pair(context) {
  const page = await context.newPage();
  await page.addInitScript(() => {
    if (!localStorage.getItem("vt.settings.v1")) localStorage.setItem("vt.settings.v1", JSON.stringify({ setupDone: true, loudnessAsked: true }));
  });
  await page.goto(`${BASE}/?test=1`);
  await page.waitForFunction(() => !!window.__vt);
  await micOn(page);
  await page.locator("#settings-btn").click();
  await page.locator("#open-remote").click();
  await page.locator("#remote-toggle").click();
  const link = await page.locator("#remote-link").inputValue();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  const speaker = await context.newPage();
  await speaker.goto(link + "&test=1");
  await speaker.locator("#speaker-start").click();
  await expect(speaker.locator("#speaker-status")).toContainText("Connected", { timeout: 15000 });
  await expect.poll(() => page.evaluate(() => window.__vt.remote.state)).toBe("connected");
  await page.evaluate(() => window.__vt.engine.setTalk(true));
  await expect.poll(() => arriving(speaker)).toBeGreaterThan(1e-5);
  return { page, speaker };
}

test("remote speaker: sound keeps playing while the pairing service restarts", async ({ context }) => {
  const { page, speaker } = await pair(context);
  const watch = () => {
    window.__first = window.__vtSpeaker.link.pc;
    window.__states = [];
    window.__vtSpeaker.link.addEventListener("state", (e) => window.__states.push(e.detail));
  };
  await speaker.evaluate(watch);
  await page.evaluate(() => {
    window.__states = [];
    window.__vt.remote.link.addEventListener("state", (e) => window.__states.push(e.detail));
  });

  await stopService();
  await page.waitForTimeout(1500);
  expect(await arriving(speaker)).toBeGreaterThan(1e-5);

  await startService();
  // Both pages find the service again (it retries every two seconds).
  await page.waitForTimeout(6000);
  expect(await page.evaluate(() => window.__vt.remote.state)).toBe("connected");
  expect(await speaker.evaluate(() => window.__vtSpeaker.link.state)).toBe("connected");
  expect(await speaker.evaluate(() => window.__vtSpeaker.link.pc === window.__first)).toBe(true);
  expect(await arriving(speaker)).toBeGreaterThan(1e-5);
  await expect(speaker.locator("#speaker-status")).toContainText("Connected");
  // Neither side ever left "connected".
  expect(await speaker.evaluate(() => window.__states)).toEqual([]);
  expect(await page.evaluate(() => window.__states)).toEqual([]);
});

test("remote speaker: a speaker that leaves while the service is down is still noticed", async ({ context }) => {
  const { page, speaker } = await pair(context);
  await stopService();
  await speaker.close();
  await startService();
  await expect.poll(() => page.evaluate(() => window.__vt.remote.state), { timeout: 40000 }).toBe("waiting");
});

test("remote speaker: a speaker that closes without saying goodbye is noticed, and a new one pairs", async ({ context }) => {
  const { page, speaker } = await pair(context);
  const link = speaker.url().replace(/&test=1$/, "");
  await speaker.close();
  await expect.poll(() => page.evaluate(() => window.__vt.remote.state), { timeout: 40000 }).toBe("waiting");

  const again = await context.newPage();
  await again.goto(link + "&test=1");
  await again.locator("#speaker-start").click();
  await expect(again.locator("#speaker-status")).toContainText("Connected", { timeout: 15000 });
  await expect.poll(() => arriving(again)).toBeGreaterThan(1e-5);
});

test("remote speaker: turning it off on the talking device tells the speaker at once", async ({ context }) => {
  const { page, speaker } = await pair(context);
  await page.locator("#settings-btn").click();
  await page.locator("#open-remote").click();
  await page.locator("#remote-toggle").click();
  await expect(speaker.locator("#speaker-status")).toContainText("Waiting for the talking device", { timeout: 3000 });
  expect(await speaker.evaluate(() => window.__vtSpeaker.link.pc)).toBe(null);
});
