import { test, expect } from "@playwright/test";
import { open, micOn, peak, peakOver } from "./helpers.js";

test("starred sounds have a tab, quick buttons, and are remembered", async ({ page }) => {
  const errors = await open(page);
  await page.locator("#sounds-btn").click();
  await page.locator('[data-tab="starred"]').click();
  await expect(page.locator("#sounds-sheet .empty")).toContainText("No starred sounds");
  await page.locator('[data-tab="animals"]').click();
  await page.locator('[data-star="cat"]').click();
  await page.locator('[data-tab="reactions"]').click();
  await page.locator('[data-star="giggle"]').click();
  await page.reload();
  await page.waitForFunction(() => !!window.__vt);
  await expect(page.locator("[data-quick]")).toHaveCount(2);
  await page.locator('[data-quick="giggle"]').click();
  await expect(page.locator('[data-quick="giggle"]')).toHaveClass(/playing/);
  await expect.poll(() => peak(page)).toBeGreaterThan(0.004);
  await expect(page.locator("#sounds-sheet")).toHaveCount(0);
  await page.locator("#sounds-btn").click();
  await page.locator('[data-tab="starred"]').click();
  expect(await page.locator("#sounds-sheet .tile .name").allTextContents()).toEqual(["Cat", "Giggle"]);
  expect(errors).toEqual([]);
});

test("Stop silences everything and shows only while something plays", async ({ page }) => {
  await open(page);
  await page.locator("#sounds-btn").click();
  await expect(page.locator("#sounds-stop")).toBeHidden();
  await page.locator('[data-sound="cow"]').click();
  await page.locator('[data-tab="songs"]').click();
  await page.locator('[data-sound="row"]').click();
  await page.waitForTimeout(300);
  await page.locator("#sounds-stop").click();
  await page.waitForTimeout(200);
  expect(await peakOver(page, 250)).toBe(0);
  await expect(page.locator("#sounds-stop")).toBeHidden();
});

test("the sound level changes sounds but not the voice", async ({ page }) => {
  await open(page);
  await micOn(page);
  const measure = async () => {
    await page.evaluate(() => window.__vt.soundboard.tap("cow"));
    const sound = await peakOver(page, 1500);
    await page.evaluate(() => {
      window.__vt.soundboard.stopAll();
      window.__vt.engine.setTalk(true);
    });
    await page.waitForTimeout(200);
    const voice = await peakOver(page, 300);
    await page.evaluate(() => window.__vt.engine.setTalk(false));
    await page.waitForTimeout(250);
    return { sound, voice };
  };
  const full = await measure();
  await page.evaluate(() => {
    window.__vt.settings.soundLevel = 0.25;
    window.__vt.applySounds();
  });
  const low = await measure();
  expect(low.sound).toBeLessThan(full.sound * 0.5);
  expect(low.voice).toBeGreaterThan(full.voice * 0.8);
});

test("Repeat starts a song again; without it the song ends", async ({ page }) => {
  await open(page);
  await page.locator("#sounds-btn").click();
  await expect(page.locator("#sounds-sheet")).toBeVisible();
  const run = (repeat) => page.evaluate(async (repeat) => {
    const b = window.__vt.soundboard;
    b.options.repeat = repeat;
    let starts = 0;
    const play = b.sequencer.play.bind(b.sequencer);
    b.sequencer.play = (...a) => { starts++; play(...a); };
    b.toggleMelody({ id: "tiny", name: "Tiny", tempo: 600, notes: [["C4", 1], ["D4", 1]] });
    await new Promise((r) => setTimeout(r, 2600));
    const going = b.anyPlaying;
    b.stopAll();
    b.sequencer.play = play;
    return { starts, going };
  }, repeat);
  expect(await run(false)).toEqual({ starts: 1, going: false });
  const r = await run(true);
  expect(r.starts).toBeGreaterThan(1);
});

test("a calm sound keeps playing until stopped, and only one plays at a time", async ({ page }) => {
  await open(page);
  await page.locator("#sounds-btn").click();
  await page.locator('[data-tab="calm"]').click();
  await page.locator('[data-sound="rain"]').click();
  await page.waitForTimeout(1200);
  expect(await peakOver(page, 300)).toBeGreaterThan(0.005);
  await page.locator('[data-sound="fan"]').click();
  await expect(page.locator(".tile.playing")).toHaveCount(1);
  await page.locator('[data-sound="fan"]').click();
  await page.waitForTimeout(350);
  expect(await peakOver(page, 250)).toBe(0);
});

test("the sleep timer fades out, stops, and clears", async ({ page }) => {
  await open(page);
  await page.locator("#sounds-btn").click();
  await page.locator('[data-tab="calm"]').click();
  await page.locator('[data-sound="rain"]').click();
  await page.locator('#sleep-choice [data-value="15"]').click();
  await expect(page.locator("#sleep-note")).toContainText("15 min");
  await page.evaluate(() => window.__vt.soundboard.setSleep(2.5 / 60));
  await page.waitForTimeout(3300);
  expect(await peakOver(page, 250)).toBe(0);
  expect(await page.evaluate(() => [window.__vt.soundboard.anyPlaying, window.__vt.soundboard.sleep])).toEqual([false, null]);
  await page.locator('[data-sound="fan"]').click();
  await page.waitForTimeout(1000);
  expect(await peakOver(page, 300)).toBeGreaterThan(0.004);
});

test("the sleep timer is remembered and starts with the first sound, in full", async ({ page }) => {
  const errors = await open(page);
  const left = () => page.evaluate(() => Math.round(window.__vt.soundboard.sleepLeftMs / 60000));
  await page.locator("#sounds-btn").click();
  await page.locator('[data-tab="calm"]').click();
  await page.locator('#sleep-choice [data-value="30"]').click();
  await expect(page.locator("#sleep-note")).toContainText("stop 30 min after they start");
  expect(await left()).toBe(0); // nothing plays yet
  await page.reload();
  await page.waitForFunction(() => !!window.__vt);
  await page.evaluate(() => window.__vt.playSound("rain"));
  await expect(page.locator("#now-playing")).toContainText("Stops in 30 min");
  // Another sound lets it run on; starting again from silence starts it again.
  await page.evaluate(() => (window.__vt.soundboard.sleep.ends -= 20 * 60000));
  await page.evaluate(() => window.__vt.playSound("fan"));
  expect(await left()).toBe(10);
  await page.locator("#now-stop").click();
  await page.evaluate(() => window.__vt.playSound("twinkle"));
  await expect.poll(left).toBe(30);
  await page.locator("#sounds-btn").click();
  await page.locator('[data-tab="calm"]').click();
  await page.locator('#sleep-choice [data-value="0"]').click();
  expect(await page.evaluate(() => [window.__vt.soundboard.sleep, window.__vt.settings.sleepMinutes])).toEqual([null, 0]);
  await page.locator("#sounds-stop").click();
  await page.locator('[data-sound="rain"]').click();
  expect(await left()).toBe(0);
  expect(errors).toEqual([]);
});

test("speed and instrument change the next song, and Play all moves on", async ({ page }) => {
  await open(page);
  await page.locator("#sounds-btn").click();
  await page.locator('[data-tab="songs"]').click();
  await page.locator('#song-speed [data-value="slow"]').click();
  await page.locator('#song-instrument [data-value="flute"]').click();
  await page.locator('[data-sound="twinkle"]').click();
  await page.waitForTimeout(1200);
  const t = await page.evaluate(() => window.__vt.soundboard.sequencer.scheduled[1].t);
  expect(t).toBeCloseTo(60 / (104 * 0.75), 3);
  await page.locator("#play-all").click();
  const next = await page.evaluate(async () => {
    const b = window.__vt.soundboard;
    const first = b.song.tune.id;
    b.sequencer.current.onDone(true); // as if the song had ended
    b.sequencer.current = null;
    await new Promise((r) => setTimeout(r, 3600));
    return [first, b.song && b.song.tune.id];
  });
  expect(next).toEqual(["twinkle", "lullaby"]);
  await page.locator("#sounds-stop").click();
  expect(await page.evaluate(() => window.__vt.soundboard.anyPlaying)).toBe(false);
});

test("every instrument starts softly, stays under the limit, and has its own decay", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(async () => {
    const { playNote } = await import("/src/audio/synth/sequencer.js");
    const out = {};
    for (const id of ["box", "flute", "marimba"]) {
      const ctx = new OfflineAudioContext(1, 48000, 48000);
      playNote(ctx, ctx.destination, 0, 440, 0.8, id);
      const x = (await ctx.startRendering()).getChannelData(0);
      const pk = (a, b) => x.slice(a, b).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      out[id] = { peak: pk(0, 48000), early: pk(0, 240), late: pk(26400, 31200) };
    }
    return out;
  });
  for (const v of Object.values(r)) {
    expect(v.peak).toBeLessThanOrEqual(0.5);
    expect(v.early).toBeLessThanOrEqual(0.25 * v.peak);
  }
  expect(r.flute.late).toBeGreaterThan(r.box.late);
  expect(r.box.late).toBeGreaterThan(r.marimba.late * 1.5);
});

test("calm sounds stay under the voice and show on the main screen", async ({ page }) => {
  await open(page);
  await micOn(page);
  await page.evaluate(() => window.__vt.playSound("rain"));
  await expect(page.locator("#now-playing")).toContainText("Rain");
  await page.waitForTimeout(1100);
  const gain = () => page.evaluate(() => window.__vt.soundboard.calmOut.gain.value);
  await page.evaluate(() => {
    window.__vt.soundboard.duck();
    window.__vt.engine.setTalk(true);
  });
  await page.waitForTimeout(250);
  expect(await gain()).toBeCloseTo(0.1, 2);
  await page.evaluate(() => window.__vt.engine.setTalk(false));
  await page.waitForTimeout(1200);
  expect(await gain()).toBe(1);
  expect(await peakOver(page, 300)).toBeGreaterThan(0.004);
  await page.locator("#now-stop").click();
  await expect(page.locator("#now-playing")).toBeHidden();
});

test("calm sounds come back after hands-free switches off mid-sentence", async ({ page }) => {
  await open(page);
  await micOn(page);
  await page.evaluate(() => {
    const vt = window.__vt;
    vt.playSound("rain");
    vt.handsFree.cal = { ok: true, threshold: 0.01, returnGain: 0, delaySec: 0.2, marginDb: 30, presetWasCustom: false, ...vt.handsFree.context() };
    vt.handsFree.enable();
  });
  const gain = () => page.evaluate(() => window.__vt.soundboard.calmOut.gain.value);
  await expect.poll(gain).toBeLessThan(0.2);
  await page.evaluate(() => {
    window.__vt.handsFree.disable();
    window.__vt.refresh();
  });
  await expect.poll(gain, { timeout: 4000 }).toBe(1);
});
