// Backup files: voices, stars and preferences as JSON. Reading one puts
// every value through the same checks as storage, and rejects the whole file
// if any voice in it is bad. No DOM in here, so it runs in Node tests.

import { cleanSettings } from "./settings.js";
import { cleanToy, MAX_TOYS } from "./profiles.js";
import { validatePreset } from "./audio/voices.js";

const MAX_VOICES = 200;
// Tied to one device or one pairing, so never saved or restored.
const PRIVATE = ["micId", "remoteOn", "remoteCode", "speakerCode"];

export function makeBackup({ settings, library, toys }) {
  const keep = { ...settings };
  for (const k of PRIVATE) delete keep[k];
  return JSON.stringify({ app: "toy-voice", version: 1, settings: keep, voices: library.custom, stars: library.favourites, toys: { active: toys.activeId, list: toys.toys } }, null, 1);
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
  let toys = null;
  if (data.toys !== undefined) {
    const { active, list } = data.toys || {};
    if (!Array.isArray(list) || !list.length || list.length > MAX_TOYS) throw new Error("The toys in that backup are not valid.");
    toys = { active: String(active), list: list.map(cleanToy) };
    if (new Set(toys.list.map((t) => t.id)).size !== list.length) throw new Error("The toys in that backup are not valid.");
  }
  const settings = cleanSettings(data.settings);
  for (const k of PRIVATE) settings[k] = currentSettings[k];
  return { settings, toys, voices, stars: data.stars.filter((s) => typeof s === "string") };
}
