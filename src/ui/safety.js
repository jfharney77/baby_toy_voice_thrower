// Safety notes for parents, in plain words.

import { h, openSheet } from "./dom.js";

const NOTES = [
  ["👂", "Keep it quiet at the ear", "The toy is often right beside your child's head. Set it no louder than you talking normally, and check it with the toy held to your own ear."],
  ["🔋", "Battery and small parts", "Use a finished speaker with a closed case, and sew or zip it into the toy so it cannot come out. Loose batteries and small parts are dangerous if swallowed. Never charge it inside the toy."],
  ["🪢", "No cords", "Keep charging cables and loose strings away from your child and out of the toy."],
  ["🛏️", "Out of the cot for sleep", "Take the toy and its speaker out of the cot when your child is asleep or left alone. For songs at bedtime, put the speaker across the room."],
  ["🌡️", "Check for heat", "Stuffing holds heat in. Feel the speaker after the first few uses and stop if it is warm."],
];

export function openSafety() {
  openSheet("Using it safely", [
    ...NOTES.map(([art, title, text]) => h("div", { class: "card note" },
      h("span", { class: "note-art", "aria-hidden": "true", text: art }), h("div", {}, h("h3", { text: title }), h("p", { class: "muted", text })))),
  ], { id: "safety-sheet" });
}
