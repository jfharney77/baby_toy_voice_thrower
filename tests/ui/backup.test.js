import test from "node:test";
import assert from "node:assert/strict";
import { makeBackup, newPhoneId, readBackup, backupName, restoreQuestion } from "../../src/backup.js";
import { cleanSettings } from "../../src/settings.js";
import { BUILT_IN, VoiceLibrary } from "../../src/audio/voices.js";

import { ToyBox } from "../../src/profiles.js";
import { Phrases, MAX_PHRASES } from "../../src/speech/phrases.js";

const store = (m = {}) => ({ getItem: (k) => m[k] ?? null, setItem: (k, v) => (m[k] = v) });
const fairy = BUILT_IN.find((p) => p.id === "fairy");

test("a backup restores voices, stars and settings, and keeps private values out", () => {
  const lib = new VoiceLibrary();
  lib.put({ ...fairy, id: "my-one", name: "Pip" });
  lib.toggleFavourite("my-one");
  const settings = cleanSettings({ volume: 0.5, theme: "dark", remoteCode: "ABCDEFGH", micId: "mic1" });
  const text = makeBackup({ settings, library: lib, toys: new ToyBox(store(), { voiceId: "my-one", volume: 0.5 }) });
  assert.ok(!text.includes("ABCDEFGH") && !text.includes("mic1"));
  const back = readBackup(text, cleanSettings({ remoteCode: "ZZZZZZZZ" }));
  assert.equal(back.settings.volume, 0.5);
  assert.equal(back.settings.theme, "dark");
  assert.equal(back.settings.remoteCode, "ZZZZZZZZ");
  assert.equal(back.toys.list[0].voiceId, "my-one");
  const other = new VoiceLibrary();
  other.replace(back.voices, back.stars);
  assert.equal(other.get("my-one").name, "Pip");
  assert.ok(other.isFavourite("my-one"));
});

test("bad backups are refused with a reason", () => {
  const s = cleanSettings({});
  const wrap = (o) => JSON.stringify({ app: "toy-voice", version: 1, voices: [], stars: [], settings: {}, ...o });
  for (const t of ["", "{", "{}", wrap({ version: 2 }), wrap({ toys: { list: [{ id: "<b>", name: "x", volume: 0.2 }] } }), wrap({ voices: "x" }), wrap({ voices: [{ id: "a" }] }), wrap({ voices: [{ ...fairy, id: "a", gainDb: 90 }] })]) {
    assert.throws(() => readBackup(t, s), Error, t);
  }
  assert.equal(readBackup(wrap({ settings: { volume: 99 } }), s).settings.volume, 0.35);
});

test("a deleted voice comes back where it was", () => {
  const lib = new VoiceLibrary();
  for (const id of ["a", "b", "c"]) lib.put({ ...fairy, id, name: id });
  lib.favourites = ["normal", "b", "bear"];
  const gone = lib.remove("b");
  assert.equal(lib.get("b"), null);
  lib.restore(gone);
  assert.deepEqual(lib.custom.map((p) => p.id), ["a", "b", "c"]);
  assert.deepEqual(lib.favourites, ["normal", "b", "bear"]);
});

test("a backup file is named by its date", () => {
  assert.equal(backupName(new Date(2026, 0, 5, 23, 59)), "toy-voice-backup-2026-01-05.json");
});

test("the question before loading says what arrives and what goes", () => {
  const here = { library: { custom: [1, 2, 3] }, toys: { toys: [1] } };
  assert.equal(restoreQuestion({ voices: [1], toys: { list: [1, 2] } }, here),
    "This backup has 1 voice of your own and 2 toys. It replaces what is on this phone now: 3 voices of your own and 1 toy, and your settings. Load it?");
  // Older backups hold no toys, and leave the toys here alone.
  assert.doesNotMatch(restoreQuestion({ voices: [], toys: null }, here), /toy/);
});

const twoToys = () => {
  const box = new ToyBox(store(), { voiceId: "bear", volume: 0.5 });
  box.update("toy-1", { loudnessAt: 5000, askIn: null });
  box.add({ name: "Bun", emoji: "🐰", voiceId: "mouse", volume: 0.2 });
  return box;
};
const checks = (list) => list.map((t) => [t.loudnessAt, t.askIn]);

test("loudness checks come back only on the phone the backup was made on", () => {
  const here = cleanSettings({ phoneId: newPhoneId() });
  assert.match(here.phoneId, /^[0-9a-f]{24}$/);
  const lib = new VoiceLibrary();
  const text = makeBackup({ settings: here, library: lib, toys: twoToys() });
  const same = readBackup(text, here);
  assert.deepEqual([same.samePhone, checks(same.toys.list)], [true, [[5000, null], [0, 3]]]);
  for (const phoneId of ["", newPhoneId()]) {
    const other = readBackup(text, cleanSettings({ phoneId }));
    assert.deepEqual([other.samePhone, checks(other.toys.list)], [false, [[0, 0], [0, 0]]]);
    assert.deepEqual([other.settings.phoneId, other.toys.list[0].volume], [phoneId, 0.5]);
  }
  // Two phones that have no id yet are not the same phone.
  const none = readBackup(makeBackup({ settings: cleanSettings({}), library: lib, toys: twoToys() }), cleanSettings({}));
  assert.deepEqual([none.samePhone, checks(none.toys.list)], [false, [[0, 0], [0, 0]]]);
});

test("a backup from before this change loads, and its check does not count", () => {
  const old = { app: "toy-voice", version: 1, voices: [], stars: [], settings: { volume: 0.3, loudnessDone: true, loudnessAt: 7000, loudnessAsked: true, talkCount: 3 } };
  const toys = { active: "toy-1", list: [{ id: "toy-1", name: "Ted", emoji: "🧸", voiceId: "bear", volume: 0.3 }] };
  const back = readBackup(JSON.stringify({ ...old, toys }), cleanSettings({ phoneId: "abc" }));
  assert.deepEqual([back.samePhone, checks(back.toys.list)], [false, [[0, 0]]]);
  assert.ok(!("loudnessDone" in back.settings));
  assert.equal(readBackup(JSON.stringify(old), cleanSettings({})).toys, null);
  const box = twoToys(); // toys already here keep a check done here
  box.askUnchecked();
  assert.deepEqual(checks(box.toys), [[5000, null], [0, 0]]);
});

test("a loudness setting the backup lacks or garbles never makes this phone louder", () => {
  const read = (settings, current) => {
    const { volume, maxVolume, quietOn, quietFrom, quietMax } = readBackup(JSON.stringify({ app: "toy-voice", version: 1, voices: [], stars: [], settings }), cleanSettings(current)).settings;
    return { volume, maxVolume, quietOn, quietFrom, quietMax };
  };
  const quiet = { volume: 0.2, maxVolume: 0.5, quietOn: true, quietFrom: "18:00", quietMax: 0.3 };
  for (const missing of [undefined, null, {}, { volume: "1", maxVolume: 7, quietOn: "no", quietFrom: "late", quietMax: null }]) assert.deepEqual(read(missing, quiet), quiet);
  // Louder than the defaults here: the defaults win.
  assert.deepEqual(read({}, { volume: 0.9, quietMax: 0.8 }), { volume: 0.35, maxVolume: 1, quietOn: false, quietFrom: "19:30", quietMax: 0.4 });
  // The sleep timer: a backup without one does not turn this phone's off.
  const timer = (settings) => readBackup(JSON.stringify({ app: "toy-voice", version: 1, voices: [], stars: [], settings }), cleanSettings({ sleepMinutes: 30 })).settings.sleepMinutes;
  assert.deepEqual([timer({}), timer({ sleepMinutes: 7 }), timer({ sleepMinutes: 0 }), timer({ sleepMinutes: 60 })], [30, 30, 0, 60]);
  // Values that are there are used as they are.
  const given = { volume: 0.6, maxVolume: 0.9, quietOn: false, quietFrom: "20:00", quietMax: 0.5 };
  assert.deepEqual(read(given, quiet), given);
});

test("a backup holds the quick phrases and the child's name, but not the speaking voice", () => {
  const here = cleanSettings({});
  const phrases = new Phrases(store());
  phrases.replace({ list: ["Hi {name}", "Night night"], name: "Robin" });
  phrases.setVoice("voice-of-this-phone");
  const text = makeBackup({ settings: here, library: new VoiceLibrary(), toys: twoToys(), phrases });
  assert.ok(!text.includes("voice-of-this-phone"));
  const back = readBackup(text, here);
  assert.deepEqual(back.phrases, { list: ["Hi {name}", "Night night"], name: "Robin" });
  const s = store();
  const other = new Phrases(s);
  other.setVoice("another");
  other.replace(back.phrases);
  const again = new Phrases(s);
  assert.deepEqual([again.list, again.name, again.voiceURI], [["Hi {name}", "Night night"], "Robin", "another"]);
  assert.match(restoreQuestion(back, { library: { custom: [] }, toys: { toys: [1] } }), /your quick phrases and the child's name, and your settings\. Load it\?$/);
});

test("a backup without phrases, or with damaged ones, leaves the phrases here alone", () => {
  const read = (more) => readBackup(JSON.stringify({ app: "toy-voice", version: 1, voices: [], stars: [], settings: {}, ...more }), cleanSettings({})).phrases;
  for (const more of [{}, { phrases: null }, { phrases: "x" }, { phrases: { name: "Robin" } }, { phrases: { list: "x" } }]) assert.equal(read(more), null);
  assert.deepEqual(read({ phrases: { list: [5, "ok", "ok"], name: 7 } }), { list: ["ok"], name: "" });
  assert.deepEqual(read({ phrases: { list: [] } }).list, [], "an emptied list stays empty");
  assert.equal(read({ phrases: { list: Array.from({ length: 99 }, (_, i) => `p${i}`) } }).list.length, MAX_PHRASES);
});
