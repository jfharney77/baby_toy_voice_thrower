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

export class Phrases {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    let data = null;
    try {
      data = JSON.parse(storage.getItem(PHRASES_KEY) || "null");
    } catch {}
    Object.assign(this, cleanPhrases(data));
  }

  save() {
    try {
      this.storage.setItem(PHRASES_KEY, JSON.stringify({ list: this.list, name: this.name, voiceURI: this.voiceURI }));
    } catch {
      // Private mode or full storage: kept for this visit only.
    }
  }

  // Returns false for an empty phrase, a repeat or a full list.
  add(text) {
    const t = tidy(text);
    if (!t || this.list.includes(t) || this.list.length >= MAX_PHRASES) return false;
    this.list.push(t);
    this.save();
    return true;
  }

  edit(index, text) {
    const t = tidy(text);
    if (!t || index < 0 || index >= this.list.length) return false;
    if (this.list.some((x, i) => x === t && i !== index)) return false;
    this.list[index] = t;
    this.save();
    return true;
  }

  remove(index) {
    if (index < 0 || index >= this.list.length) return false;
    this.list.splice(index, 1);
    this.save();
    return true;
  }

  // Swaps in the phrases and name from a backup; the speaking voice stays.
  replace({ list, name }) {
    Object.assign(this, cleanPhrases({ list, name, voiceURI: this.voiceURI }));
    this.save();
  }

  setName(name) {
    this.name = String(name || "").trim().slice(0, MAX_NAME);
    this.save();
  }

  setVoice(uri) {
    this.voiceURI = String(uri || "").slice(0, 300);
    this.save();
  }
}
