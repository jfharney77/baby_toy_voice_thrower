// Backup files: voices, stars and preferences as JSON. Reading one puts
// every value through the same checks as storage, and rejects the whole file
// if any voice in it is bad. No DOM in here, so it runs in Node tests.

import { cleanSettings } from "./settings.js";
import { cleanToy, withOldSounds, MAX_TOYS } from "./profiles.js";
import { validatePreset } from "./audio/voices.js";

const MAX_VOICES = 200;
// Tied to one device or one pairing, so never saved or restored.
const PRIVATE = ["micId", "remoteOn", "remoteCode", "speakerCode"];

export function makeBackup({ settings, library, toys }) {
  const keep = { ...settings };
  for (const k of PRIVATE) delete keep[k];
  return JSON.stringify({ app: "toy-voice", version: 1, settings: keep, voices: library.custom, stars: library.favourites, toys: { active: toys.activeId, list: toys.toys } }, null, 1);
}

// "toy-voice-backup-2026-01-05.json", by the phone's own calendar.
export function backupName(date) {
  const two = (n) => String(n).padStart(2, "0");
  return `toy-voice-backup-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}.json`;
}

// The question asked before a backup replaces what is here.
export function restoreQuestion({ voices, toys }, { library, toys: box }) {
  const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const yours = (v, t) => `${count(v, "voice")} of your own${t === null ? "" : ` and ${count(t, "toy")}`}`;
  return `This backup has ${yours(voices.length, toys ? toys.list.length : null)}. It replaces what is on this phone now: ${yours(library.custom.length, toys ? box.toys.length : null)}, and your settings. Load it?`;
}

export function readBackup(text, currentSettings) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That file is damaged or is not a backup.");
  }
  if (!data || data.app !== "toy-voice") throw new Error("That file is not a Toy Voice backup.");
  if (data.version !== 1) throw new Error("That backup was made by a newer version of the app.");
  if (!Array.isArray(data.voices) || data.voices.length > MAX_VOICES || !Array.isArray(data.stars)) throw new Error("That backup is damaged.");
  let voices;
  try {
    voices = data.voices.map(validatePreset);
  } catch (err) {
    throw new Error(`A voice in that backup is not valid. ${err.message}`);
  }
  // Before each toy had its own stars, a backup kept one list with the settings.
  const sounds = data.settings ? data.settings.starSounds : undefined;
  let toys = null;
  if (data.toys !== undefined) {
    const { active, list } = data.toys || {};
    if (!Array.isArray(list) || !list.length || list.length > MAX_TOYS) throw new Error("The toys in that backup are not valid.");
    toys = { active: String(active), list: withOldSounds(list, sounds).map(cleanToy) };
    if (new Set(toys.list.map((t) => t.id)).size !== list.length) throw new Error("The toys in that backup are not valid.");
  }
  const settings = cleanSettings(data.settings);
  for (const k of PRIVATE) settings[k] = currentSettings[k];
  return { settings, toys, sounds, voices, stars: data.stars.filter((s) => typeof s === "string") };
}
