import test from "node:test";
import assert from "node:assert/strict";
import { splitText, fillName, localVoices, speechFor, speechVolume, Speech, SPEECH_MAX } from "../../src/speech/tts.js";
import { Phrases, PHRASES_KEY, STARTER_PHRASES, MAX_PHRASES, cleanPhrases } from "../../src/speech/phrases.js";
import { BUILT_IN } from "../../src/audio/voices.js";
import { volumeCap } from "../../src/quiet-hours.js";
import { cleanSettings } from "../../src/settings.js";

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
};

test("long text is split on sentences, then words, and nothing is lost", () => {
  const long = "Once upon a time there was a little bear who lived in a very big forest with lots of tall trees. ".repeat(4) + "The end!";
  const parts = splitText(long, 120);
  assert.ok(long.length > 200);
  assert.ok(parts.length >= 5);
  for (const p of parts) assert.ok(p.length <= 120, p);
  assert.equal(parts.join(" ").replace(/\s+/g, " "), long.replace(/\s+/g, " ").trim());
  const word = "a".repeat(400);
  assert.equal(splitText(word, 180).join(""), word);
  assert.deepEqual(splitText("Hi. How are you? Good!"), ["Hi.", "How are you?", "Good!"]);
  assert.deepEqual(splitText("   "), []);
});

test("{name} is filled, or dropped neatly when there is no name", () => {
  assert.equal(fillName("Hello, {name}!", "Ada"), "Hello, Ada!");
  assert.equal(fillName("Hello, {name}!", ""), "Hello!");
  assert.equal(fillName("{name}, time for bed", "Sam"), "Sam, time for bed");
  assert.equal(fillName("Where's your nose?", "Sam"), "Where's your nose?");
});

test("only voices that run on the device are offered, in the phone's language first", () => {
  const voices = [
    { name: "Cloud", lang: "en-US", localService: false, voiceURI: "c" },
    { name: "Zed", lang: "en-GB", localService: true, voiceURI: "z" },
    { name: "Amy", lang: "en-US", localService: true, voiceURI: "a" },
    { name: "Hans", lang: "de-DE", localService: true, voiceURI: "h", default: true },
  ];
  assert.deepEqual(localVoices(voices, "en-US").map((v) => v.voiceURI), ["a", "z"]);
  assert.deepEqual(localVoices(voices, "fr").map((v) => v.voiceURI), ["h", "a", "z"]);
  assert.deepEqual(localVoices([voices[0]], "en"), []);
});

test("every built-in voice has a clear pitch and speed, and custom voices follow their shifter", () => {
  for (const p of BUILT_IN) {
    const s = speechFor(p);
    assert.ok(s.pitch >= 0 && s.pitch <= 2, p.id);
    assert.ok(s.rate >= 0.7 && s.rate <= 1.3, p.id);
  }
  assert.deepEqual(speechFor(BUILT_IN.find((p) => p.id === "mouse")), { pitch: 1.8, rate: 1.1 });
  const high = speechFor({ builtIn: false, shifter: { pitchRatio: 2 } });
  const low = speechFor({ builtIn: false, shifter: { pitchRatio: 0.5 } });
  assert.ok(high.pitch > 1.5 && low.pitch < 0.5);
  assert.ok(high.rate <= 1.3 && low.rate >= 0.7);
});

test("typed speech follows the toy volume, the highest volume and quiet hours, and never passes its cap", () => {
  assert.equal(speechVolume(0, 1), 0);
  assert.equal(speechVolume(1, 1), SPEECH_MAX);
  assert.ok(speechVolume(0.35, 1) < speechVolume(0.8, 1));
  assert.equal(speechVolume(1, 0.4), speechVolume(0.4, 1));
  const night = new Date(2026, 0, 1, 21, 0);
  const s = cleanSettings({ volume: 1, maxVolume: 0.7, quietOn: true, quietFrom: "19:30", quietTo: "07:00", quietMax: 0.3 });
  assert.equal(speechVolume(s.volume, volumeCap(s, night)), speechVolume(0.3, 1));
  assert.equal(speechVolume(s.volume, volumeCap(s, new Date(2026, 0, 1, 12, 0))), speechVolume(0.7, 1));
});

function fakeSynth(voices) {
  const synth = new EventTarget();
  synth.spoken = [];
  synth.cancelled = 0;
  synth.speaking = false;
  synth.pending = false;
  synth.getVoices = () => voices;
  synth.speak = (u) => {
    synth.spoken.push(u);
    synth.speaking = true;
  };
  synth.cancel = () => {
    synth.cancelled++;
    synth.speaking = false;
  };
  return synth;
}
class Utterance {
  constructor(text) {
    this.text = text;
  }
}

test("Speech queues the parts, holds pitch, speed and volume to range, and cancels", () => {
  const synth = fakeSynth([{ name: "Amy", lang: "en-US", localService: true, voiceURI: "a" }]);
  const speech = new Speech({ synth, Utterance, lang: "en-US" });
  assert.equal(speech.available, true);
  const changes = [];
  speech.addEventListener("change", () => changes.push(speech.speaking));
  assert.equal(speech.say("One. Two.", { pitch: 5, rate: 3, volume: 0.9 }), true);
  assert.deepEqual(synth.spoken.map((u) => u.text), ["One.", "Two."]);
  assert.deepEqual(synth.spoken.map((u) => [u.pitch, u.rate, u.volume]), [[2, 1.3, SPEECH_MAX], [2, 1.3, SPEECH_MAX]]);
  synth.spoken[0].onend();
  assert.equal(speech.speaking, true);
  synth.spoken[1].onend();
  assert.equal(speech.speaking, false);
  speech.say("Again");
  speech.cancel();
  assert.equal(speech.speaking, false);
  assert.ok(synth.cancelled >= 1);
  // A late end from a cancelled line changes nothing.
  speech.say("Third");
  synth.spoken[2].onend();
  assert.equal(speech.speaking, true);
  assert.deepEqual(changes, [true, false, true, false, true]);
  assert.equal(speech.say("Quiet", { volume: 0 }), false);
});

test("with no voice on the device, or no speech at all, typed speech is unavailable", () => {
  const net = new Speech({ synth: fakeSynth([{ name: "Cloud", lang: "en", localService: false, voiceURI: "c" }]), Utterance });
  assert.equal(net.available, false);
  assert.equal(net.say("Hello"), false);
  const none = new Speech({ synth: null, Utterance: null });
  assert.equal(none.available, false);
  none.cancel();
});

test("quick phrases can be added, changed and deleted, and are kept", () => {
  const storage = memory();
  const p = new Phrases(storage);
  assert.deepEqual(p.list, STARTER_PHRASES);
  assert.equal(p.add("  Good   morning "), true);
  assert.equal(p.add("Good morning"), false);
  assert.equal(p.add(""), false);
  assert.equal(p.edit(0, "Hi there"), true);
  assert.equal(p.edit(0, "Yay!"), false);
  assert.equal(p.remove(1), true);
  p.setName(" Ada ");
  p.setVoice("a");
  const again = new Phrases(storage);
  assert.equal(again.list[0], "Hi there");
  assert.equal(again.list.at(-1), "Good morning");
  assert.ok(!again.list.includes("I love you"));
  assert.equal(again.name, "Ada");
  assert.equal(again.voiceURI, "a");
  while (again.list.length < MAX_PHRASES) again.add(`Phrase ${again.list.length}`);
  assert.equal(again.add("One too many"), false);
  storage.setItem(PHRASES_KEY, "{not json");
  assert.deepEqual(new Phrases(storage).list, STARTER_PHRASES);
  assert.deepEqual(cleanPhrases({ list: [1, "ok", "ok", ""], name: 5 }), { list: ["ok"], name: "", voiceURI: "" });
  assert.deepEqual(cleanPhrases({ list: [] }).list, []);
});

test("two tabs: a change starts from what is stored, even in a tab that heard nothing", () => {
  const storage = memory();
  const a = new Phrases(storage), b = new Phrases(storage);
  a.add("From A");
  a.setName("Robin");
  b.add("From B");
  assert.deepEqual([b.list.slice(-2), b.name], [["From A", "From B"], "Robin"]);
  // A still shows its old list. Changing its first phrase changes that one, wherever it is now.
  b.remove(0);
  assert.equal(a.edit(1, "Love you"), true);
  assert.deepEqual([a.list[0], a.list.includes("From B")], ["Love you", true]);
  assert.equal(b.remove(0), false, "gone: it was changed in A");
  assert.equal(b.list[0], "Love you");
  a.setVoice("v");
  assert.deepEqual([new Phrases(storage).voiceURI, new Phrases(storage).name], ["v", "Robin"]);
});

test("phrases that cannot be saved are kept for the visit", () => {
  const storage = memory();
  const p = new Phrases(storage);
  p.add("Saved");
  storage.setItem = () => { throw new Error("full"); };
  p.add("One");
  p.add("Two");
  assert.deepEqual(p.list.slice(-3), ["Saved", "One", "Two"]);
});
