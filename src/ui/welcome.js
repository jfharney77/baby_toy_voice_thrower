// Shown once, on the first visit.

import { h, openSheet } from "./dom.js";
import { openSafety } from "./safety.js";

const STEPS = [
  ["🧸", "Pair the toy's speaker", "Turn it on and connect it in your phone's Bluetooth settings."],
  ["🔉", "Set a safe loudness", "It sits close to little ears. Settings has a short check for this."],
  ["🎤", "Hold the button and talk", "The toy speaks in the voice you pick. Nothing is recorded."],
];

export function openWelcome(app) {
  const seen = () => {
    if (app.settings.welcomed) return;
    app.settings.welcomed = true;
    app.save();
  };
  const sheet = openSheet("Welcome", [
    ...STEPS.map(([art, title, text]) => h("div", { class: "card note" },
      h("span", { class: "note-art", "aria-hidden": "true", text: art }), h("div", {}, h("h3", { text: title }), h("p", { class: "muted", text })))),
    h("div", { class: "row" },
      h("button", { class: "pill primary", type: "button", id: "welcome-start", text: "Start", onclick: () => {
        seen(); // the sheet's close event comes a moment later; a reload could beat it
        sheet.close();
      } }),
      h("button", { class: "pill quiet", type: "button", text: "Safety notes", onclick: () => openSafety() })),
  ], { id: "welcome-sheet", onClose: seen });
}
