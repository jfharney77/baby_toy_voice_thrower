// Keeps two open tabs out of each other's way: only one holds the
// microphone, and a change saved in one shows up in the other.

import { SETTINGS_KEY, loadSettings } from "./settings.js";
import { STORAGE_KEY } from "./audio/voices.js";
import { TOYS_KEY } from "./profiles.js";
import { PHRASES_KEY } from "./speech/phrases.js";

// These belong to one tab's connection, not to the app as a whole.
const OWN = ["remoteOn", "remoteCode", "speakerCode", "micId", "micWanted"];

export function linkTabs({ onMicElsewhere, onChange, settings, library, toys, phrases }) {
  window.addEventListener("storage", (e) => {
    if (e.key === SETTINGS_KEY) {
      const next = loadSettings();
      for (const k of OWN) delete next[k];
      Object.assign(settings, next);
    } else if (e.key === STORAGE_KEY) library.load();
    else if (e.key === TOYS_KEY) toys.load();
    else {
      if (e.key === PHRASES_KEY) phrases.load();
      return;
    }
    onChange();
  });
  if (typeof BroadcastChannel !== "function") return { micOn() {} };
  const channel = new BroadcastChannel("toy-voice");
  channel.onmessage = (e) => e.data === "mic-on" && onMicElsewhere();
  return { micOn: () => channel.postMessage("mic-on") };
}
