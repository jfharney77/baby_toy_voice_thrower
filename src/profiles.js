// Toys: each has a name, a picture, a voice and a volume. Switching toys
// applies both. No DOM in here, so it runs in Node tests.

export const TOYS_KEY = "vt.profiles.v1";
export const MAX_TOYS = 8;

export function cleanToy(t) {
  if (!t || typeof t !== "object") throw new Error("Not a toy.");
  const out = {
    id: String(t.id || ""), name: String(t.name || "").trim().slice(0, 20), emoji: String(t.emoji || "🧸").slice(0, 8),
    voiceId: String(t.voiceId || "normal"), volume: t.volume,
  };
  if (!/^[a-z0-9-]{1,40}$/.test(out.id) || !/^[a-z0-9-]{1,40}$/.test(out.voiceId)) throw new Error("The toy has a bad id.");
  if (!out.name) throw new Error("The toy needs a name.");
  if (typeof out.volume !== "number" || !(out.volume >= 0 && out.volume <= 1)) throw new Error("The toy's volume is out of range.");
  return out;
}

export class ToyBox {
  constructor(storage, first) {
    this.storage = storage;
    this.toys = [cleanToy({ id: "toy-1", name: "My toy", emoji: "🧸", ...first })];
    this.activeId = "toy-1";
    this.load();
  }

  load() {
    try {
      const data = JSON.parse(this.storage.getItem(TOYS_KEY) || "null");
      if (data) this._set(data.toys, data.active);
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

  add({ name, emoji, voiceId, volume }) {
    if (this.toys.length >= MAX_TOYS) throw new Error(`There is room for ${MAX_TOYS} toys.`);
    let n = 1;
    while (this.toys.some((t) => t.id === `toy-${n}`)) n++;
    const toy = cleanToy({ id: `toy-${n}`, name, emoji, voiceId, volume });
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
