// About, problem reports and help.

import { h, openSheet, copyText } from "./dom.js";
import { toast } from "./toast.js";
import { VERSION } from "../config.js";
import { looksBluetooth } from "../audio/route-check.js";

export function agoText(at, now = Date.now()) {
  if (!at) return "Not done yet";
  const days = Math.floor((now - at) / 86400000);
  return days < 1 ? "Done today" : days === 1 ? "Done yesterday" : days < 60 ? `Done ${days} days ago` : `Done ${Math.floor(days / 30)} months ago`;
}

// Everything useful for a problem report. Names, codes and device names stay out.
export function reportText(app) {
  const { micId, remoteCode, speakerCode, phoneId, ...settings } = app.settings;
  const { micLabel, micId: id, ...facts } = app.engine.facts();
  const lines = {
    app: `Toy Voice ${VERSION}`,
    browser: navigator.userAgent,
    screen: `${innerWidth}x${innerHeight} at ${devicePixelRatio}`,
    installed: matchMedia("(display-mode: standalone)").matches,
    microphone: app.engine.micOn ? (looksBluetooth(micLabel) ? "on, Bluetooth" : "on") : "off",
    remote: app.remote.state,
    voices: app.library.custom.length,
    toys: app.toys.toys.length,
    loudnessChecked: app.toys.toys.filter((t) => t.loudnessAt).length,
    audio: facts,
    settings,
  };
  return Object.entries(lines).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join("\n");
}

function storageUsed() {
  let n = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith("vt.")) n += k.length + localStorage.getItem(k).length;
    }
  } catch {}
  return n < 1024 ? "less than 1 KB" : `${Math.round(n / 1024)} KB`;
}

export function aboutCard(app) {
  return h("div", { class: "card", id: "about-card" },
    h("p", {}, "Toy Voice ", h("span", { id: "version", text: VERSION })),
    h("p", { class: "muted", text: `Your voices and settings use ${storageUsed()} on this phone.` }),
    h("div", { class: "row" },
      h("button", { class: "pill", type: "button", id: "open-help", text: "Help", onclick: () => openHelp() }),
      h("button", { class: "pill quiet", type: "button", id: "copy-report", text: "Copy details for a problem report", onclick: async () => {
        const text = reportText(app);
        toast((await copyText(text)) ? "Details copied. They leave out names and codes." : "The details could not be copied.");
      } })));
}

const HELP = [
  ["The toy makes no sound", "Check that the toy's speaker is on and connected in your phone's Bluetooth settings, then turn up the phone's own volume. If the moving line under the Talk button shows sound, the app is working and the speaker is the place to look. Settings, Check setup walks through it."],
  ["The sound comes from the phone, or is muffled", "Some phones change how they treat a Bluetooth speaker while the microphone is on. Sounds and songs work best with the microphone off, so an iPhone or iPad turns it off before each one; press Talk to turn it back on. For the voice, use a second device as the remote speaker: the one beside the toy never turns its microphone on."],
  ["Calm sounds with the screen off", "On most Android phones and computers they carry on until you stop them or the sleep timer ends. iPhones and iPads often stop a web page's sound when the screen locks, more so when it was opened from the home screen, and a web page cannot prevent that. There, leave the screen on. Songs, the voice and the microphone always stop when you leave the app."],
  ["There is a delay", "Bluetooth adds a delay the app cannot remove, often a quarter of a second. Settings, Measure the delay shows yours. Short phrases hide it well."],
  ["Talking without holding the button", "Hold the Talk button and slide up to lock it on. Tap to stop. It also stops by itself after a minute. Hands-free opens the microphone whenever you speak and needs a short setup."],
  ["Making a new voice", "Open More, pick a voice close to what you want, and tap the button at the bottom. Drag the dot on the pad to change pitch and size. Listen plays it without the microphone."],
  ["Keyboard", "Hold Space to talk. Keys 1 to 6 pick a voice from the main screen, and S opens Sounds."],
];

export function openHelp() {
  openSheet("Help", HELP.map(([q, a]) => h("details", { class: "card help" }, h("summary", { text: q }), h("p", { text: a }))), { id: "help-sheet" });
}
