import test from "node:test";
import assert from "node:assert/strict";
import { ToyBox, TOYS_KEY } from "../../src/profiles.js";
import { SETTINGS_KEY, loadSettings, movedSettings, saveSettings } from "../../src/settings.js";

const store = (m = {}) => ({ m, getItem: (k) => m[k] ?? null, setItem: (k, v) => (m[k] = v) });
const first = { voiceId: "bear", volume: 0.4 };
const toy = (id, more = {}) => ({ id, name: id, emoji: "🧸", voiceId: "bear", volume: 0.3, ...more });
const checks = (box) => box.toys.map((t) => [t.loudnessAt, t.askIn]);

// Opens the toys as the app does, with what an older version left in storage.
function openOld(settings, toys = null) {
  const s = store({ [SETTINGS_KEY]: JSON.stringify(settings) });
  if (toys) s.m[TOYS_KEY] = JSON.stringify({ version: 1, active: toys[0].id, toys });
  return { s, box: new ToyBox(s, first, movedSettings(s)) };
}

test("each toy has its own loudness check, and a new toy starts without one", () => {
  const s = store();
  const box = new ToyBox(s, first);
  assert.deepEqual(checks(box), [[0, 3]]);
  box.update("toy-1", { loudnessAt: 5000, askIn: null });
  const bun = box.add({ name: "Bun", emoji: "🐰", voiceId: "mouse", volume: 0.2 });
  assert.deepEqual(checks(box), [[5000, null], [0, 3]]);
  box.update("toy-1", { volume: 0.9, name: "Ted" });
  assert.deepEqual(checks(new ToyBox(s, first)), [[5000, null], [0, 3]]);
  box.remove(bun.id);
  box.restore(bun, 0);
  assert.deepEqual(checks(box), [[0, 3], [5000, null]]);
});

test("talks count for the toy in use, down to asking", () => {
  const box = new ToyBox(store(), first);
  box.add({ name: "Bun", emoji: "🐰", voiceId: "mouse", volume: 0.2 });
  for (let i = 0; i < 5; i++) box.countTalk();
  assert.deepEqual(checks(box), [[0, 0], [0, 3]]);
  box.update("toy-1", { askIn: null });
  box.countTalk();
  assert.equal(box.active.askIn, null, "answered stays answered");
});

test("an old check carries over to a single toy, and outlasts the old settings", () => {
  for (const toys of [null, [toy("toy-1")]]) {
    const { s, box } = openOld({ loudnessDone: true, loudnessAt: 7000, loudnessAsked: true }, toys);
    assert.deepEqual(checks(box), [[7000, null]]);
    saveSettings(loadSettings(s), s);
    assert.deepEqual(movedSettings(s), {});
    assert.deepEqual(checks(new ToyBox(s, first, movedSettings(s))), [[7000, null]]);
  }
  assert.deepEqual(checks(openOld({ loudnessAsked: true }).box), [[0, null]], "a reminder already closed stays closed");
});

test("an old check that is unclear is asked for again", () => {
  const done = { loudnessDone: true, loudnessAt: 7000, loudnessAsked: true };
  assert.deepEqual(checks(openOld(done, [toy("toy-1"), toy("toy-2")]).box), [[0, 3], [0, 3]], "which toy was it?");
  assert.deepEqual(checks(openOld(done, [toy("toy-2")]).box), [[0, 3]], "not the first toy");
  assert.deepEqual(checks(openOld({ loudnessDone: true, loudnessAsked: true }).box), [[0, 3]], "no date");
  assert.deepEqual(checks(openOld({ loudnessDone: true, loudnessAt: "x" }).box), [[0, 0]], "a bad date");
  assert.deepEqual(checks(openOld({ loudnessAt: 7000 }).box), [[0, 3]], "a date but not done");
});

test("an old check never replaces what a toy already has", () => {
  const { box } = openOld({ loudnessDone: true, loudnessAt: 7000 }, [toy("toy-1", { loudnessAt: 0, askIn: 0 })]);
  assert.deepEqual(checks(box), [[0, 0]]);
});

test("damaged check values mean ask, and do not lose the toy", () => {
  for (const bad of [{ loudnessAt: "today", askIn: null }, { loudnessAt: null, askIn: null }, { loudnessAt: -1, askIn: null }, { loudnessAt: 1e99, askIn: null }, { askIn: null }]) {
    const { box } = openOld({}, [toy("toy-1", bad)]);
    assert.deepEqual([box.active.name, ...checks(box)[0]], ["toy-1", 0, 0], JSON.stringify(bad));
  }
  for (const askIn of [-1, 1.5, 99, "2", undefined]) assert.equal(openOld({}, [toy("toy-1", { loudnessAt: 5, askIn })]).box.active.askIn, 0, String(askIn));
});
