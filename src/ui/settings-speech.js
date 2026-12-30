// The Typed speech card in Settings: which of the phone's voices to use, the
// child's name for {name}, and a preview.

import { h } from "./dom.js";
import { SPEECH_MAX } from "../speech/tts.js";
import { MAX_NAME } from "../speech/phrases.js";

export function speechCard(app) {
  const { speech, phrases } = app;
  if (!speech.available) return null;
  const select = h("select", { id: "speech-voice", "aria-label": "Speaking voice" },
    ...speech.voices.map((v) => h("option", { value: v.voiceURI, text: `${v.name} (${v.lang})` })));
  select.value = speech.voice(phrases.voiceURI).voiceURI;
  select.addEventListener("change", () => phrases.setVoice(select.value));
  const name = h("input", {
    class: "text-input", id: "child-name", type: "text", maxlength: String(MAX_NAME), autocomplete: "off",
    "aria-label": "Child's name", placeholder: "Child's name", value: phrases.name,
  });
  name.addEventListener("change", () => phrases.setName(name.value));
  // From another tab, or from a backup.
  const follow = () => {
    if (!name.isConnected) return phrases.removeEventListener("change", follow);
    if (document.activeElement !== name) name.value = phrases.name;
    select.value = speech.voice(phrases.voiceURI).voiceURI;
  };
  phrases.addEventListener("change", follow);
  const note = h("p", { class: "notice", role: "status", hidden: true });
  const preview = h("button", { class: "pill", type: "button", id: "speech-preview", text: "Preview", onclick: () => {
    const problem = app.say(`Hello${phrases.name ? ", {name}" : ""}! This is how loud I talk when you type.`);
    note.textContent = problem || "";
    note.hidden = !problem;
  } });
  return h("div", { class: "card", id: "speech-card" },
    h("h3", { text: "Typed speech" }),
    h("p", { class: "muted", text: "The voice the phone uses when you type to talk. Some voices ignore the pitch; preview a few to find one that suits the toy." }),
    h("div", { class: "row nowrap" }, select, preview),
    note,
    h("label", { class: "stack" }, h("span", { text: "Child's name, for {name} in a phrase. Kept on this phone, and in any backup you save." }), name),
    h("p", { class: "muted", text: `Typed speech does not pass through the app's sound limiter, so it is held lower: at most ${Math.round(SPEECH_MAX * 100)}% of the phone's speech volume, following the toy volume, the highest volume and quiet hours. Check it with the toy at your own ear.` }));
}
