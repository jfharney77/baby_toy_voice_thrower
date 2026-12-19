import test from "node:test";
import assert from "node:assert/strict";
import { makeBackup, readBackup, backupName, restoreQuestion } from "../../src/backup.js";
import { cleanSettings } from "../../src/settings.js";
import { BUILT_IN, VoiceLibrary } from "../../src/audio/voices.js";

import { ToyBox } from "../../src/profiles.js";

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
