// The Sound safety card in Settings.

import { h } from "./dom.js";
import { openSafety } from "./safety.js";
import { slider, switchRow } from "./controls.js";
import { quietSummary } from "../quiet-hours.js";

const pct = (v) => `${Math.round(v * 100)}%`;

export function safetyCard(app) {
  const s = app.settings;
  const change = (key) => (v) => {
    s[key] = v;
    app.save();
    app.applyVolume();
    showState();
  };
  const state = h("p", { class: "muted", id: "quiet-state", role: "status" });
  const showState = () => {
    state.textContent = quietSummary(s, app.now());
    state.classList.toggle("notice", s.quietOn && s.quietFrom === s.quietTo);
    state.classList.toggle("muted", !(s.quietOn && s.quietFrom === s.quietTo));
  };
  const time = (key, label) => h("label", { class: "field" }, h("span", { text: label }), h("input", {
    class: "text-input", type: "time", value: s[key], id: key === "quietFrom" ? "quiet-from" : "quiet-to", onchange: (e) => e.target.value && change(key)(e.target.value),
  }));
  const hours = h("div", { class: "stack", hidden: !s.quietOn },
    h("div", { class: "row nowrap" }, time("quietFrom", "From"), time("quietTo", "Until")),
    slider("Volume in quiet hours, at most", { min: 0.1, max: 1, step: 0.05, value: s.quietMax, id: "quiet-max", format: pct }, change("quietMax")),
    state);
  showState();
  return h("div", { class: "card", id: "safety-card" },
    slider("Highest volume", { min: 0.2, max: 1, step: 0.05, value: s.maxVolume, id: "max-volume", format: pct }, (v) => {
      s.maxVolume = v;
      app.save();
      app.applyVolume();
    }),
    h("p", { class: "muted", text: "The volume slider stops here, for every toy." }),
    switchRow("Quiet hours", s.quietOn, (on) => {
      change("quietOn")(on);
      hours.hidden = !on;
    }, { id: "quiet-switch" }),
    hours,
    h("div", { class: "row" }, h("button", { class: "pill quiet", type: "button", id: "open-safety", text: "Safety notes", onclick: () => openSafety() })));
}
