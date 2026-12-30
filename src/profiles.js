// Toys: each has a name, a picture, a voice, a volume, its own starred sounds
// and its own loudness check. Switching toys applies the voice and volume. No
// DOM in here, so it runs in Node tests.

export const TOYS_KEY = "vt.profiles.v1";
export const MAX_TOYS = 8;
export const MAX_SOUNDS = 40;
const TALKS_FIRST = 3;
const ID = /^[a-z0-9-]{1,40}$/;

// loudnessAt: when the loudness check was last done with this toy; 0 is never.
// askIn: how many talks until the app asks for it. 0 is "ask now", and stays
// until the parent answers; null is "answered". Values that make no sense mean
// the check is asked for, never that it was done.
function cleanCheck({ loudnessAt: at, askIn }) {
  if (at === undefined && askIn === undefined) return { loudnessAt: 0, askIn: TALKS_FIRST };
  if (typeof at !== "number" || !(at >= 0 && at <= 1e15)) return { loudnessAt: 0, askIn: 0 };
  return { loudnessAt: at, askIn: askIn === null || (Number.isInteger(askIn) && askIn >= 0 && askIn <= TALKS_FIRST) ? askIn : 0 };
}

// Starred sounds in order, without repeats. Anything that is not an id is dropped.
const cleanSounds = (list) => (Array.isArray(list) ? [...new Set(list.filter((x) => typeof x === "string" && ID.test(x)))].slice(0, MAX_SOUNDS) : []);

// Toys stored before each had its own stars all start with the ones they shared.
export const withOldSounds = (list, sounds) => list.map((t) => ({ sounds, ...t }));

// Fills in toys stored before each had its own check. The one check the app
// used to keep did not say which toy it was for, so it counts only when there
// is a single toy, the first one. A check with no date does not count.
function withOldCheck(list, old) {
  if (list.length !== 1 || list[0].id !== "toy-1") return list;
  const check = old.loudnessDone === true
    ? old.loudnessAt ? { loudnessAt: old.loudnessAt, askIn: null } : {}
    : old.loudnessAsked === true ? { loudnessAt: 0, askIn: null } : {};
  return [{ ...check, ...list[0] }];
}

export function cleanToy(t) {
  if (!t || typeof t !== "object") throw new Error("Not a toy.");
  const out = {
    id: String(t.id || ""), name: String(t.name || "").trim().slice(0, 20), emoji: String(t.emoji || "🧸").slice(0, 8),
    voiceId: String(t.voiceId || "normal"), volume: t.volume,
    sounds: cleanSounds(t.sounds), ...cleanCheck(t),
  };
  if (!ID.test(out.id) || !ID.test(out.voiceId)) throw new Error("The toy has a bad id.");
  if (!out.name) throw new Error("The toy needs a name.");
  if (typeof out.volume !== "number" || !(out.volume >= 0 && out.volume <= 1)) throw new Error("The toy's volume is out of range.");
  return out;
}

export class ToyBox {
  // `old`: settings from before they moved to each toy, or {}.
  constructor(storage, first, old = {}) {
    this.storage = storage;
    const start = { id: "toy-1", name: "My toy", emoji: "🧸", ...first };
    this.toys = [cleanToy(start)];
    this.activeId = "toy-1";
    this.load(old, [start]);
    if (Object.keys(old).length) this.save(); // the settings will not hold them for long
  }

  load(old = {}, start = null) {
    try {
      const data = JSON.parse(this.storage.getItem(TOYS_KEY) || "null") || (start && { toys: start });
      if (data) this._set(withOldSounds(withOldCheck(data.toys, old), old.starSounds), data.active);
    } catch {
      // Damaged data: carry on with the toys already here.
    }
  }

  _set(toys, active) {
    const clean = toys.slice(0, MAX_TOYS).map(cleanToy);
    if (!clean.length || new Set(clean.map((t) => t.id)).size !== clean.length) throw new Error("The toys are not valid.");
    this.toys = clean;
    this.activeId = clean.some((t) => t.id === active) ? active : clean[0].id;
  }

  replace(toys, active) {
    this._set(toys, active);
    this.save();
  }

  save() {
    try {
      this.storage.setItem(TOYS_KEY, JSON.stringify({ version: 1, active: this.activeId, toys: this.toys }));
    } catch {
      // Storage full or blocked: the toys last for this visit.
    }
  }

  get active() {
    return this.toys.find((t) => t.id === this.activeId);
  }

  select(id) {
    if (!this.toys.some((t) => t.id === id)) return null;
    this.activeId = id;
    this.save();
    return this.active;
  }

  add({ name, emoji, voiceId, volume, sounds }) {
    if (this.toys.length >= MAX_TOYS) throw new Error(`There is room for ${MAX_TOYS} toys.`);
    let n = 1;
    while (this.toys.some((t) => t.id === `toy-${n}`)) n++;
    const toy = cleanToy({ id: `toy-${n}`, name, emoji, voiceId, volume, sounds });
    this.toys.push(toy);
    this.save();
    return toy;
  }

  // "Toy 2", "Toy 3"…: the first such name no toy has yet.
  nextName() {
    let n = this.toys.length + 1;
    while (this.toys.some((t) => t.name.toLowerCase() === `toy ${n}`)) n++;
    return `Toy ${n}`;
  }

  update(id, change) {
    const i = this.toys.findIndex((t) => t.id === id);
    if (i < 0) return;
    this.toys[i] = cleanToy({ ...this.toys[i], ...change, id });
    this.save();
  }

  // Stars a sound for the toy in use, or takes the star off.
  toggleSound(sound) {
    const { id, sounds } = this.active;
    this.update(id, { sounds: sounds.includes(sound) ? sounds.filter((s) => s !== sound) : [...sounds, sound].slice(-MAX_SOUNDS) });
  }

  // The check counts for one phone. Asks at once for every toy without one.
  askUnchecked() {
    for (const t of this.toys) if (!t.loudnessAt) this.update(t.id, { askIn: 0 });
  }

  // Asks for the loudness check after a few talks with the toy in use.
  countTalk() {
    const { id, askIn } = this.active;
    if (askIn) this.update(id, { askIn: askIn - 1 });
  }

  // Puts a removed toy back where it was. False if there is no room or its id is taken.
  restore(toy, at) {
    if (this.toys.length >= MAX_TOYS || this.toys.some((t) => t.id === toy.id)) return false;
    this.toys.splice(Math.min(Math.max(0, at), this.toys.length), 0, cleanToy(toy));
    this.save();
    return true;
  }

  // The last toy stays. Returns the toy now in use.
  remove(id) {
    if (this.toys.length > 1) this.toys = this.toys.filter((t) => t.id !== id);
    if (!this.active) this.activeId = this.toys[0].id;
    this.save();
    return this.active;
  }
}
