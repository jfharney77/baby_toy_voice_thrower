// Small settings store in localStorage. Everything stays on the phone.

export const SETTINGS_KEY = "vt.settings.v1";

const bool = (v) => typeof v === "boolean";
const num = (lo, hi) => (v) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
const text = (max) => (v) => typeof v === "string" && v.length <= max;
const oneOf = (...list) => (v) => list.includes(v);
const ids = (max) => (v) => Array.isArray(v) && v.length <= max && v.every((x) => typeof x === "string" && /^[a-z0-9-]{1,40}$/.test(x));
const time = (v) => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

// name: [default, check]. A stored value that fails its check is ignored.
const SCHEMA = {
  volume: [0.35, num(0, 1)],
  micId: [null, (v) => v === null || text(500)(v)],
  voiceId: ["normal", text(40)],
  setupDone: [false, bool],
  micWanted: [true, bool],
  remoteOn: [false, bool],
  remoteCode: ["", text(12)],
  speakerCode: ["", text(12)],
  // A random name for this phone, made when it first saves a backup, so that
  // loading the backup can tell whether it came from here.
  phoneId: ["", text(40)],
  // Look
  theme: ["auto", oneOf("auto", "light", "dark")],
  dim: [false, bool],
  accent: ["orange", oneOf("orange", "berry", "blue", "green", "violet")],
  tint: [true, bool],
  textScale: [1, oneOf(1, 1.15, 1.3)],
  contrast: ["auto", oneOf("auto", "high")],
  motion: ["auto", oneOf("auto", "reduced")],
  // Talking
  vibrate: [true, bool],
  micGain: [1, num(0.5, 3)],
  idleMinutes: [15, oneOf(0, 5, 15)],
  wakeLock: [true, bool],
  // Voices and sounds
  recents: [[], ids(8)],
  voiceSort: ["suggested", oneOf("suggested", "name", "pitch")],
  soundLevel: [1, num(0, 1)],
  sleepMinutes: [0, oneOf(0, 15, 30, 60)],
  songRepeat: [false, bool],
  songSpeed: ["normal", oneOf("slow", "normal", "fast")],
  songInstrument: ["box", oneOf("box", "flute", "marimba")],
  // Sound safety
  maxVolume: [1, num(0.2, 1)],
  quietOn: [false, bool],
  quietFrom: ["19:30", time],
  quietTo: ["07:00", time],
  quietMax: [0.4, num(0.1, 1)],
  welcomed: [false, bool],
  // When each check was last finished, in milliseconds. The loudness check is kept with each toy.
  setupAt: [0, num(0, 1e15)],
  delayAt: [0, num(0, 1e15)],
};

// Whether a stored value is there and makes sense.
export const goodSetting = (key, v) => v !== undefined && SCHEMA[key][1](v);

export function cleanSettings(data) {
  const out = {};
  for (const [key, [fallback]] of Object.entries(SCHEMA)) {
    const v = data && typeof data === "object" ? data[key] : undefined;
    out[key] = goodSetting(key, v) ? v : Array.isArray(fallback) ? [...fallback] : fallback;
  }
  return out;
}

// Settings that have since moved to each toy, as an older version stored them.
// They go from storage the next time settings are saved.
const MOVED = ["loudnessDone", "loudnessAt", "loudnessAsked", "starSounds"];

export function movedSettings(storage = globalThis.localStorage) {
  try {
    const data = JSON.parse(storage.getItem(SETTINGS_KEY)) || {};
    return Object.fromEntries(MOVED.filter((k) => data[k] !== undefined).map((k) => [k, data[k]]));
  } catch {
    return {};
  }
}

export function loadSettings(storage = globalThis.localStorage) {
  try {
    return cleanSettings(JSON.parse(storage.getItem(SETTINGS_KEY) || "{}"));
  } catch {
    return cleanSettings({});
  }
}

export function saveSettings(settings, storage = globalThis.localStorage) {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Private mode or full storage: settings last for this visit only.
  }
}
