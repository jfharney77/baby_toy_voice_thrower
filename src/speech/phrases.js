// Quick phrases for type-to-talk, kept in localStorage on this device only.

export const PHRASES_KEY = "vt.phrases.v1";
export const MAX_PHRASES = 24;
export const MAX_PHRASE = 200;
export const MAX_NAME = 40;
export const STARTER_PHRASES = ["Hello, {name}!", "I love you", "Peekaboo!", "Time for bed", "Where's your nose?", "Yay!"];

const tidy = (t) => String(t || "").replace(/\s+/g, " ").trim().slice(0, MAX_PHRASE);

// What is stored: { list: [text], name: "" }. Anything odd falls back.
export function cleanPhrases(data) {
  const list = Array.isArray(data && data.list)
    ? [...new Set(data.list.filter((t) => typeof t === "string").map(tidy).filter(Boolean))].slice(0, MAX_PHRASES)
    : [...STARTER_PHRASES];
  const name = typeof (data && data.name) === "string" ? data.name.trim().slice(0, MAX_NAME) : "";
  const voiceURI = typeof (data && data.voiceURI) === "string" ? data.voiceURI.slice(0, 300) : "";
  return { list, name, voiceURI };
}

// Another tab may have changed what is stored, and a tab that was asleep may
// not have heard, so every change starts from the stored phrases. Fires
// "change" when the phrases are replaced from outside.
export class Phrases extends EventTarget {
  constructor(storage = globalThis.localStorage) {
    super();
    this.storage = storage;
    this._unsaved = false;
    Object.assign(this, cleanPhrases(this._stored()));
  }

  _stored() {
    try {
      return JSON.parse(this.storage.getItem(PHRASES_KEY) || "null");
    } catch {
      return null;
    }
  }

  // Takes up what is stored. Changes that could not be saved are kept instead.
  _sync() {
    const data = this._unsaved ? null : this._stored();
    if (data) Object.assign(this, cleanPhrases(data));
  }

  load() {
    Object.assign(this, cleanPhrases(this._stored()));
    this.dispatchEvent(new Event("change"));
  }

  save() {
    this._unsaved = true;
    try {
      this.storage.setItem(PHRASES_KEY, JSON.stringify({ list: this.list, name: this.name, voiceURI: this.voiceURI }));
      this._unsaved = false;
    } catch {
      // Private mode or full storage: kept for this visit only.
    }
  }

  // Returns false for an empty phrase, a repeat or a full list.
  add(text) {
    const t = tidy(text);
    this._sync();
    if (!t || this.list.includes(t) || this.list.length >= MAX_PHRASES) return false;
    this.list.push(t);
    this.save();
    return true;
  }

  // Where the phrase the caller sees at `index` is now; -1 if it has gone.
  _find(index) {
    const was = this.list[index];
    this._sync();
    return was === undefined ? -1 : this.list.indexOf(was);
  }

  edit(index, text) {
    const t = tidy(text);
    index = this._find(index);
    if (!t || index < 0) return false;
    if (this.list.some((x, i) => x === t && i !== index)) return false;
    this.list[index] = t;
    this.save();
    return true;
  }

  remove(index) {
    index = this._find(index);
    if (index < 0) return false;
    this.list.splice(index, 1);
    this.save();
    return true;
  }

  // Swaps in the phrases and name from a backup; the speaking voice stays.
  replace({ list, name }) {
    this._sync();
    Object.assign(this, cleanPhrases({ list, name, voiceURI: this.voiceURI }));
    this.save();
    this.dispatchEvent(new Event("change"));
  }

  setName(name) {
    this._sync();
    this.name = String(name || "").trim().slice(0, MAX_NAME);
    this.save();
  }

  setVoice(uri) {
    this._sync();
    this.voiceURI = String(uri || "").slice(0, 300);
    this.save();
  }
}
