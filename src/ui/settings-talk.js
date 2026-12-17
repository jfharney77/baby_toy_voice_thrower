// The Talking card in Settings.

import { h } from "./dom.js";
import { switchRow, slider, choice } from "./controls.js";

export function talkCard(app) {
  const s = app.settings;
  const set = (key) => (v) => {
    s[key] = v;
    app.save();
    app.refresh();
  };
  const meter = h("div", { class: "meter", id: "mic-meter", role: "img", "aria-label": "Microphone level" }, h("span"));
  const onStatus = () => {
    if (!card.isConnected) return app.engine.removeEventListener("status", onStatus);
    meter.firstChild.style.width = app.engine.micOn ? `${Math.min(100, Math.sqrt(app.engine.level) * 200)}%` : "0%";
  };
  app.engine.addEventListener("status", onStatus);
  const card = h("div", { class: "card", id: "talk-card" },
    slider("Microphone sensitivity", { min: 0.5, max: 3, step: 0.1, value: s.micGain, id: "mic-gain", format: (v) => `${v.toFixed(1)}×` }, app.setMicGain),
    meter,
    h("p", { class: "muted", text: "Turn the microphone on and speak to see how well it hears you. The toy stays silent here. Turn the sensitivity up for whispering." }),
    choice("Turn the microphone off when idle", [[5, "5 min"], [15, "15 min"], [0, "Never"]], s.idleMinutes, set("idleMinutes"), { id: "idle-choice" }),
    navigator.vibrate ? switchRow("Vibrate when talking starts and stops", s.vibrate, set("vibrate"), { id: "vibrate-switch" }) : null,
    navigator.wakeLock ? switchRow("Keep the screen on while in use", s.wakeLock, set("wakeLock"), { id: "wake-switch" }) : null);
  return card;
}
