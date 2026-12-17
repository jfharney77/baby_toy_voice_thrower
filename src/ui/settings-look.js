// The Look card in Settings.

import { h } from "./dom.js";
import { choice, switchRow } from "./controls.js";
import { ACCENTS } from "./color.js";

export function lookCard(app) {
  const s = app.settings;
  const set = (key) => (v) => {
    s[key] = v;
    app.save();
    app.look();
  };
  const swatches = h("div", { class: "swatches", role: "group", "aria-label": "Colour" });
  const draw = () => swatches.replaceChildren(...Object.entries(ACCENTS).map(([id, a]) => h("button", {
    class: "swatch", type: "button", "aria-label": a.name, "aria-pressed": String(s.accent === id), dataset: { accent: id },
    style: `background:${a.light[0]}`,
    onclick: () => {
      set("accent")(id);
      draw();
      swatches.querySelector(`[data-accent="${id}"]`).focus();
    },
  })));
  draw();
  return h("div", { class: "card", id: "look-card" },
    choice("Theme", [["auto", "Same as phone"], ["light", "Light"], ["dark", "Dark"]], s.theme, set("theme"), { id: "theme-choice" }),
    h("div", { class: "field" }, h("span", { text: "Colour" }), swatches),
    choice("Text size", [[1, "Normal"], [1.15, "Large"], [1.3, "Largest"]], s.textScale, set("textScale"), { id: "text-choice" }),
    switchRow("Talk button takes the voice's colour", s.tint, set("tint"), { id: "tint-switch" }),
    switchRow("High contrast", s.contrast === "high", (on) => set("contrast")(on ? "high" : "auto"), { id: "contrast-switch" }),
    switchRow("Less motion", s.motion === "reduced", (on) => set("motion")(on ? "reduced" : "auto"), { id: "motion-switch" }),
    switchRow("Bedtime dim", s.dim, set("dim"), { id: "dim-switch" }));
}
