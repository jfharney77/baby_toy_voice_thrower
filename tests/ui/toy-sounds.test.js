import test from "node:test";
import assert from "node:assert/strict";
import { ToyBox, TOYS_KEY, MAX_SOUNDS } from "../../src/profiles.js";
import { SETTINGS_KEY, loadSettings, movedSettings, saveSettings, cleanSettings } from "../../src/settings.js";
import { makeBackup, readBackup } from "../../src/backup.js";

const store = (m = {}) => ({ m, getItem: (k) => m[k] ?? null, setItem: (k, v) => (m[k] = v) });
const first = { voiceId: "bear", volume: 0.4 };
const toy = (id, more = {}) => ({ id, name: id, emoji: "🧸", voiceId: "bear", volume: 0.3, ...more });
const sounds = (box) => box.toys.map((t) => t.sounds);

test("each toy keeps its own starred sounds, in the order starred", () => {
  const s = store();
  const box = new ToyBox(s, first);
  box.toggleSound("cat");
  box.toggleSound("giggle");
  box.select(box.add({ name: "Bun", emoji: "🐰", voiceId: "mouse", volume: 0.2, sounds: box.active.sounds }).id);
  assert.deepEqual(sounds(box), [["cat", "giggle"], ["cat", "giggle"]], "a new toy starts with the same ones");
  box.toggleSound("cat");
  box.toggleSound("cow");
  assert.deepEqual(sounds(box), [["cat", "giggle"], ["giggle", "cow"]]);
  assert.deepEqual(sounds(new ToyBox(s, first)), sounds(box));
  for (let i = 0; i < MAX_SOUNDS + 5; i++) box.toggleSound(`s-${i}`);
  assert.equal(box.active.sounds.length, MAX_SOUNDS);
});

test("stars every toy used to share go to each of them, once", () => {
  const settings = JSON.stringify({ starSounds: ["cat", "cow"] });
  assert.deepEqual(sounds(new ToyBox(store(), first, movedSettings(store({ [SETTINGS_KEY]: settings })))), [["cat", "cow"]]);
  const s = store({ [SETTINGS_KEY]: settings, [TOYS_KEY]: JSON.stringify({ version: 1, active: "b", toys: [toy("a"), toy("b")] }) });
  const box = new ToyBox(s, first, movedSettings(s));
  assert.deepEqual(sounds(box), [["cat", "cow"], ["cat", "cow"]]);
  box.toggleSound("cat");
  // The old list may still be in storage, or already gone. Neither matters now.
  assert.deepEqual(sounds(new ToyBox(s, first, movedSettings(s))), [["cat", "cow"], ["cow"]]);
  saveSettings(loadSettings(s), s);
  assert.deepEqual(sounds(new ToyBox(s, first, movedSettings(s))), [["cat", "cow"], ["cow"]]);
});

test("damaged stars are dropped without losing the toy", () => {
  for (const [bad, left] of [["x", []], [null, []], [["cat", 5, "<b>", "cat", "cow"], ["cat", "cow"]]]) {
    const box = new ToyBox(store({ [TOYS_KEY]: JSON.stringify({ toys: [toy("a", { sounds: bad })] }) }), first);
    assert.deepEqual([box.active.name, box.active.sounds], ["a", left]);
  }
});

test("backups carry each toy's stars, and older ones give the shared stars to every toy", () => {
  const now = cleanSettings({});
  const box = new ToyBox(store(), first);
  box.toggleSound("cat");
  box.add({ name: "Bun", emoji: "🐰", voiceId: "mouse", volume: 0.2 });
  const back = readBackup(makeBackup({ settings: now, library: { custom: [], favourites: [] }, toys: box }), now);
  assert.deepEqual(back.toys.list.map((t) => t.sounds), [["cat"], []]);
  const old = { app: "toy-voice", version: 1, voices: [], stars: [], settings: { starSounds: ["cow"] } };
  assert.deepEqual(readBackup(JSON.stringify({ ...old, toys: { active: "a", list: [toy("a"), toy("b")] } }), now).toys.list.map((t) => t.sounds), [["cow"], ["cow"]]);
  assert.deepEqual(readBackup(JSON.stringify(old), now).sounds, ["cow"]);
});
