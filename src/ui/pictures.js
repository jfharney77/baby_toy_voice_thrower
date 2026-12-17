// Picks the picture for a voice or a toy.

import { h, openSheet } from "./dom.js";

export const PICTURES = [
  "🎭", "🧸", "🐰", "🦊", "🐼", "🐸", "🦄", "🐙", "🦖", "👾", "🧚", "🤖", "👻", "🐲", "🦁", "🐧",
  "🐨", "🐯", "🐮", "🐷", "🐵", "🐔", "🦉", "🐝", "🦋", "🐢", "🐳", "🦒", "🐘", "🦔", "🐿️", "🧙",
  "🧜", "👸", "🤴", "🦸", "⛄", "🌟", "🚂", "🎈",
];

export function pictureButton(value, label = "Picture", onPick = () => {}) {
  const btn = h("button", { class: "picture", type: "button", onclick: () => {
    const all = PICTURES.includes(me.value) ? PICTURES : [me.value, ...PICTURES];
    const sheet = openSheet("Choose a picture", h("div", { class: "pictures" }, all.map((e) => h("button", {
      type: "button", text: e, "aria-label": `Picture ${e}`, "aria-pressed": String(e === me.value), dataset: { picture: e },
      onclick: () => {
        me.value = e;
        draw();
        onPick(e);
        sheet.close();
      },
    }))), { id: "pictures-sheet" });
  } });
  const me = { el: btn, value };
  const draw = () => {
    btn.textContent = me.value;
    btn.setAttribute("aria-label", `${label}: ${me.value}. Change`);
  };
  draw();
  return me;
}
