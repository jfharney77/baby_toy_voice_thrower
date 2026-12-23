// Type-to-talk: the phone's own speech synthesis says a typed line in a voice
// that suits the selected character. Only voices that run on the device are
// used, so no text leaves the phone.
//
// This speech does not pass through the Web Audio graph, so the limiter cannot
// reach it. Its loudness is held down here instead: the toy volume, after the
// highest-volume setting and quiet hours, scaled so the top is conservative.

import { volumeToGain } from "../audio/output.js";

// The loudest typed speech can be, as a share of the phone's speech volume.
export const SPEECH_MAX = 0.6;
export const PITCH = [0, 2];
export const RATE = [0.7, 1.3];
export const CHUNK = 180; // characters; some browsers stop long lines early

const clamp = (x, [lo, hi]) => Math.min(hi, Math.max(lo, x));

// Pitch and speed for the built-in characters. The same kind of character,
// not the same voice as the live one.
const SPEECH = {
  normal: { pitch: 1, rate: 1 },
  mouse: { pitch: 1.8, rate: 1.1 },
  bear: { pitch: 0.4, rate: 0.85 },
  robot: { pitch: 1, rate: 0.9 },
  giant: { pitch: 0.2, rate: 0.75 },
  fairy: { pitch: 1.8, rate: 1.05 },
  dragon: { pitch: 0.3, rate: 0.8 },
  kitten: { pitch: 1.7, rate: 1.05 },
  puppy: { pitch: 1.5, rate: 1.15 },
  wizard: { pitch: 0.7, rate: 0.8 },
  baby: { pitch: 1.7, rate: 0.9 },
  alien: { pitch: 1.4, rate: 1.2 },
  ghost: { pitch: 0.8, rate: 0.75 },
};

// A custom voice takes its pitch from how far its shifter moves the voice.
export function speechFor(preset) {
  const known = preset && preset.builtIn && SPEECH[preset.id];
  if (known) return { ...known };
  const ratio = (preset && preset.shifter && preset.shifter.pitchRatio) || 1;
  const pitch = clamp(1 + Math.log2(ratio) * 1.2, PITCH);
  const rate = clamp(1 + Math.log2(ratio) * 0.2, RATE);
  return { pitch: Math.round(pitch * 100) / 100, rate: Math.round(rate * 100) / 100 };
}

// utterance.volume for a toy volume (0–1) and the cap in force.
export function speechVolume(volume, cap = 1) {
  const v = Math.min(volume, cap);
  if (!(v > 0)) return 0;
  return Math.round(volumeToGain(v) * SPEECH_MAX * 1000) / 1000;
}

// Splits text into parts no longer than `max`, on sentence ends where it can,
// then on spaces, so nothing is cut off and nothing is lost.
export function splitText(text, max = CHUNK) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?…]+(?:[.!?…]+["'”’)]*|$)\s*/g) || [clean];
  const parts = [];
  for (const s of sentences.map((x) => x.trim()).filter(Boolean)) {
    if (s.length <= max) {
      parts.push(s);
      continue;
    }
    let line = "";
    for (const word of s.split(" ")) {
      for (let w = word; w; ) {
        const room = line ? max - line.length - 1 : max;
        if (w.length <= room) {
          line = line ? `${line} ${w}` : w;
          w = "";
        } else if (!line) {
          parts.push(w.slice(0, max)); // one very long word
          w = w.slice(max);
        } else {
          parts.push(line);
          line = "";
        }
      }
    }
    if (line) parts.push(line);
  }
  return parts;
}

// Fills {name} with the child's name, or drops it neatly when there is none.
export function fillName(text, name) {
  const n = String(name || "").trim();
  if (n) return String(text).replace(/\{name\}/gi, n);
  return String(text).replace(/,?\s*\{name\}/gi, "").replace(/\s+([!?.,])/g, "$1").trim();
}

// Voices that run on this device, for the phone's language first.
export function localVoices(voices, lang = "en") {
  const base = String(lang || "en").toLowerCase().split("-")[0];
  const local = (voices || []).filter((v) => v && v.localService === true);
  const same = local.filter((v) => String(v.lang || "").toLowerCase().split(/[-_]/)[0] === base);
  return (same.length ? same : local).slice().sort((a, b) => (b.default ? 1 : 0) - (a.default ? 1 : 0) || a.name.localeCompare(b.name));
}

// Speaks one line at a time through speechSynthesis. Events: "change" when
// speaking starts or stops, "voices" when the list of voices changes.
export class Speech extends EventTarget {
  constructor({ synth = globalThis.speechSynthesis, Utterance = globalThis.SpeechSynthesisUtterance, lang = globalThis.navigator && navigator.language } = {}) {
    super();
    this.synth = synth || null;
    this.Utterance = Utterance || null;
    this.lang = lang || "en";
    this.voices = [];
    this.speaking = false;
    this._run = 0;
    if (!this.synth || !this.Utterance) return;
    const load = () => {
      this.voices = localVoices(this.synth.getVoices(), this.lang);
      this.dispatchEvent(new CustomEvent("voices"));
    };
    load();
    if (this.synth.addEventListener) this.synth.addEventListener("voiceschanged", load);
  }

  // Hidden unless at least one voice runs on the device.
  get available() {
    return this.voices.length > 0;
  }

  voice(uri) {
    return this.voices.find((v) => v.voiceURI === uri) || this.voices[0] || null;
  }

  // Call from a tap: iPhones only speak in response to one.
  say(text, { voiceURI = "", pitch = 1, rate = 1, volume = SPEECH_MAX } = {}) {
    this.cancel();
    const parts = splitText(text);
    const voice = this.voice(voiceURI);
    if (!parts.length || !voice || !(volume > 0)) return false;
    const run = ++this._run;
    let left = parts.length;
    const done = () => {
      if (run !== this._run || --left > 0) return;
      this._setSpeaking(false);
    };
    for (const part of parts) {
      const u = new this.Utterance(part);
      u.voice = voice;
      u.lang = voice.lang;
      u.pitch = clamp(pitch, PITCH);
      u.rate = clamp(rate, RATE);
      u.volume = Math.min(SPEECH_MAX, Math.max(0, volume));
      u.onend = done;
      u.onerror = done;
      this.synth.speak(u);
    }
    this._setSpeaking(true);
    return true;
  }

  cancel() {
    this._run++;
    if (this.synth && (this.speaking || this.synth.speaking || this.synth.pending)) this.synth.cancel();
    this._setSpeaking(false);
  }

  _setSpeaking(on) {
    if (on === this.speaking) return;
    this.speaking = on;
    this.dispatchEvent(new CustomEvent("change"));
  }
}
