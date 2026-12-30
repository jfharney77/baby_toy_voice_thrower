import { test, expect } from "@playwright/test";
import { open, micOn, holdTalk, releaseTalk } from "./helpers.js";

// Headless Chrome has no voices of its own, so these tests put a stand-in for
// speechSynthesis on the page. It records what it is asked to say.
function fakeSpeech(voices) {
  return (list) => {
    const synth = new EventTarget();
    window.__spoken = [];
    window.__cancels = 0;
    let queue = [];
    synth.speaking = false;
    synth.pending = false;
    synth.getVoices = () => list;
    synth.speak = (u) => {
      window.__spoken.push({ text: u.text, pitch: u.pitch, rate: u.rate, volume: u.volume, voice: u.voice && u.voice.voiceURI });
      queue.push(u);
      synth.speaking = true;
    };
    synth.cancel = () => {
      window.__cancels++;
      window.__cancelAt = performance.now();
      queue = [];
      synth.speaking = false;
    };
    // Finishes everything queued, as the phone would.
    window.__finish = () => {
      const q = queue;
      queue = [];
      synth.speaking = false;
      for (const u of q) u.onend && u.onend();
    };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  };
}

const VOICES = [
  { name: "Cloud", lang: "en-US", localService: false, voiceURI: "cloud", default: true },
  { name: "Amy", lang: "en-US", localService: true, voiceURI: "amy" },
  { name: "Ben", lang: "en-GB", localService: true, voiceURI: "ben" },
];

async function openWith(page, voices = VOICES, opts = {}) {
  await page.addInitScript(fakeSpeech(), voices);
  return open(page, opts);
}

const spoken = (page) => page.evaluate(() => window.__spoken);

test("type to talk: a typed line is said in the selected character's pitch and speed, by a voice on the phone", async ({ page }) => {
  const errors = await openWith(page);
  await page.evaluate(() => window.__vt.selectVoice("mouse"));
  await expect(page.locator("#type-btn")).toBeVisible();
  await page.locator("#type-btn").click();
  await page.locator("#say-text").fill("Hello there, little one");
  await page.locator("#say-go").click();
  const [line] = await spoken(page);
  expect(line).toMatchObject({ text: "Hello there, little one", pitch: 1.8, rate: 1.1, voice: "amy" });
  expect(line.volume).toBeGreaterThan(0);
  expect(line.volume).toBeLessThanOrEqual(0.6);
  await expect(page.locator("#say-stop")).toBeEnabled();
  await page.evaluate(() => window.__finish());
  await expect(page.locator("#say-stop")).toBeDisabled();

  // Enter speaks too, and Bear sounds like a bear.
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.__vt.selectVoice("bear"));
  await page.locator("#type-btn").click();
  await page.locator("#say-text").fill("Big hugs");
  await page.locator("#say-text").press("Enter");
  expect((await spoken(page)).at(-1)).toMatchObject({ text: "Big hugs", pitch: 0.4, rate: 0.85 });
  expect(errors).toEqual([]);
});

test("type to talk: quick phrases can be added, changed and deleted, and survive a reload", async ({ page }) => {
  await openWith(page);
  await page.locator("#type-btn").click();
  const chips = page.locator("#phrase-chips [data-phrase]");
  await expect(chips).toHaveCount(6);
  await chips.nth(2).click();
  expect((await spoken(page)).at(-1).text).toBe("Peekaboo!");

  await page.locator("#phrase-add").click();
  await page.locator("#phrase-text").fill("Look at the bunny");
  await page.locator("#phrase-save").click();
  await expect(chips).toHaveCount(7);
  await expect(chips.last()).toHaveText("Look at the bunny");

  // Edit mode, for anyone who cannot long-press.
  await page.locator("#phrases-edit").click();
  await chips.nth(1).click();
  await page.locator("#phrase-text").fill("I love you lots");
  await page.locator("#phrase-save").click();
  await chips.nth(3).click();
  await page.locator("#phrase-delete").click();
  await page.locator("#phrases-edit").click();
  await expect(chips).toHaveCount(6);

  // A long press opens the same editor.
  const box = await chips.nth(0).boundingBox();
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expect(page.locator("#phrase-text")).toHaveValue("Hello, {name}!");
  await page.locator("#phrase-cancel").click();

  await page.reload();
  await page.waitForFunction(() => !!window.__vt);
  await page.locator("#type-btn").click();
  const texts = await page.locator("#phrase-chips [data-phrase]").allTextContents();
  expect(texts).toEqual(["Hello, {name}!", "I love you lots", "Peekaboo!", "Where's your nose?", "Yay!", "Look at the bunny"]);
});

test("type to talk: the child's name and the voice are set in Settings, and the preview speaks", async ({ page }) => {
  await openWith(page);
  await page.locator("#settings-btn").click();
  await expect(page.locator("#speech-voice option")).toHaveText(["Amy (en-US)", "Ben (en-GB)"]);
  await page.locator("#speech-voice").selectOption("ben");
  await page.locator("#child-name").fill("Ada");
  await page.locator("#child-name").blur();
  await page.locator("#speech-preview").click();
  expect((await spoken(page))[0]).toMatchObject({ text: "Hello, Ada!", voice: "ben" });
  await page.keyboard.press("Escape");
  await page.locator("#type-btn").click();
  await page.locator("#phrase-chips [data-phrase]").first().click();
  expect((await spoken(page)).at(-1).text).toBe("Hello, Ada!");
});

test("type to talk: Talk and Stop cut speech off at once, and long text is said in full", async ({ page }) => {
  await openWith(page);
  await micOn(page);
  await page.locator("#type-btn").click();
  const long = "Once upon a time a little bear went for a walk in the woods to find some honey for tea. ".repeat(4).trim();
  expect(long.length).toBeGreaterThan(200);
  await page.locator("#say-text").fill(long);
  await page.locator("#say-go").click();
  const parts = await spoken(page);
  expect(parts.length).toBeGreaterThan(1);
  expect(parts.map((p) => p.text).join(" ")).toBe(long);

  await page.locator("#say-stop").click();
  expect(await page.evaluate(() => window.__vt.speech.speaking)).toBe(false);
  expect(await page.evaluate(() => window.__cancels)).toBeGreaterThan(0);

  await page.locator("#say-go").click();
  await page.keyboard.press("Escape");
  const before = await page.evaluate(() => window.__cancels);
  const t0 = await page.evaluate(() => performance.now());
  await holdTalk(page);
  expect(await page.evaluate(() => window.__cancels)).toBeGreaterThan(before);
  expect(await page.evaluate((t) => window.__cancelAt - t, t0)).toBeLessThan(100);
  expect(await page.evaluate(() => window.__vt.speech.speaking)).toBe(false);
  // While Talk is held, typed speech waits.
  expect(await page.evaluate(() => window.__vt.say("Hi"))).toContain("Let go of Talk");
  await releaseTalk(page);
});

test("type to talk: the volume follows the toy volume, the highest volume and quiet hours", async ({ page }) => {
  await openWith(page);
  const say = () => page.evaluate(() => (window.__vt.say("Hi"), window.__spoken.at(-1).volume));
  await page.evaluate(() => { window.__vt.settings.volume = 1; window.__vt.applyVolume(); });
  const full = await say();
  expect(full).toBeCloseTo(0.6, 3);
  await page.evaluate(() => { window.__vt.settings.maxVolume = 0.5; window.__vt.applyVolume(); });
  const capped = await say();
  expect(capped).toBeLessThan(full);
  await page.evaluate(() => {
    Object.assign(window.__vt.settings, { quietOn: true, quietFrom: "00:00", quietTo: "23:59", quietMax: 0.2 });
    window.__vt.applyVolume();
  });
  const quiet = await say();
  expect(quiet).toBeLessThan(capped);
  // Turning the volume down mid-line stops the louder line.
  await page.evaluate(() => {
    Object.assign(window.__vt.settings, { quietOn: false, maxVolume: 1 });
    window.__vt.applyVolume();
    window.__vt.say("A long story");
    window.__vt.settings.volume = 0.2;
    window.__vt.applyVolume();
  });
  expect(await page.evaluate(() => window.__vt.speech.speaking)).toBe(false);
  await page.evaluate(() => { window.__vt.settings.volume = 0; window.__vt.applyVolume(); });
  expect(await page.evaluate(() => window.__vt.say("Hi"))).toContain("volume is at zero");
});

test("type to talk: works with the microphone refused, and is refused with a remote speaker or hands-free on", async ({ page }) => {
  const errors = await openWith(page, VOICES, { init: () => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("denied", "NotAllowedError"); };
  } });
  await page.locator("#talk").click();
  await expect(page.locator("#banner")).toBeVisible();
  await page.locator("#type-btn").click();
  await page.locator("#say-text").fill("Hello");
  await page.locator("#say-go").click();
  expect((await spoken(page)).at(-1).text).toBe("Hello");
  await expect(page.locator("#say-note")).toBeHidden();

  await page.evaluate(() => Object.defineProperty(window.__vt.remote, "on", { value: true, configurable: true }));
  await page.locator("#say-go").click();
  await expect(page.locator("#say-note")).toContainText("remote speaker");
  await page.evaluate(() => {
    delete window.__vt.remote.on;
    Object.defineProperty(window.__vt.handsFree, "enabled", { value: true, configurable: true });
  });
  await page.locator("#say-go").click();
  await expect(page.locator("#say-note")).toContainText("hands-free");
  expect(errors.filter((e) => !/denied|NotAllowed/i.test(e))).toEqual([]);
});

test("type to talk: hidden without a voice on the phone, and without speech at all", async ({ page, context }) => {
  const errors = await openWith(page, [VOICES[0]]);
  await expect(page.locator("#type-btn")).toBeHidden();
  await page.locator("#settings-btn").click();
  await expect(page.locator("#speech-card")).toHaveCount(0);
  expect(errors).toEqual([]);

  const bare = await context.newPage();
  await bare.addInitScript(() => {
    delete window.speechSynthesis;
    delete window.SpeechSynthesisUtterance;
    Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: undefined, configurable: true });
  });
  const bareErrors = await open(bare);
  await expect(bare.locator("#type-btn")).toBeHidden();
  expect(bareErrors).toEqual([]);
});

test("type to talk: voices that arrive late show the button", async ({ page }) => {
  await page.addInitScript(fakeSpeech(), []);
  await open(page);
  await expect(page.locator("#type-btn")).toBeHidden();
  await page.evaluate((v) => {
    speechSynthesis.getVoices = () => v;
    speechSynthesis.dispatchEvent(new Event("voiceschanged"));
  }, VOICES);
  await expect(page.locator("#type-btn")).toBeVisible();
});

test("type to talk: two tabs add to the same phrases, and an open sheet follows", async ({ page, context }) => {
  const errors = await openWith(page);
  const two = await context.newPage();
  await openWith(two);
  await page.locator("#type-btn").click();
  await two.locator("#type-btn").click();
  const add = async (tab, text) => {
    await tab.locator("#phrase-add").click();
    await tab.locator("#phrase-text").fill(text);
    await tab.locator("#phrase-save").click();
  };
  await add(page, "From one");
  await expect(two.locator("#phrase-chips")).toContainText("From one");
  // An editor open on a phrase that the other tab moves still changes that phrase.
  await two.locator("[data-phrase]", { hasText: "From one" }).click({ button: "right" });
  await page.evaluate(() => window.__vt.phrases.remove(0));
  await expect(two.locator("#phrase-chips")).not.toContainText("Hello");
  await two.locator("#phrase-text").fill("From both");
  await two.locator("#phrase-save").click();
  await expect(page.locator("#phrase-chips")).toContainText("From both");
  await expect(page.locator("#phrase-chips")).not.toContainText("From one");
  await add(page, "Last");
  expect(await two.evaluate(() => JSON.parse(localStorage.getItem("vt.phrases.v1")).list)).toEqual(["I love you", "Peekaboo!", "Time for bed", "Where's your nose?", "Yay!", "From both", "Last"]);
  expect(errors).toEqual([]);
});
