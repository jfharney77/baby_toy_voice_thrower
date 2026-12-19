// Sharing voices: links, the phone's share sheet, and adding what arrives.
// A voice travels after the # in the address, which browsers never send to
// the server.

import { h, openSheet, copyText } from "./dom.js";
import { toast } from "./toast.js";
import { exportPreset, importPreset, describeVoice } from "../audio/voices.js";

export function voiceLink(preset, loc = location) {
  return `${loc.origin}${loc.pathname}#voice=${encodeURIComponent(exportPreset(preset))}`;
}

// Uses the share sheet if there is one, and the clipboard if not.
export async function shareLink(title, url, copied = "Link copied.") {
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return; // closed by the person
    }
  }
  toast((await copyText(url)) ? copied : "The link could not be copied.");
}

export function openVoiceFromAddress(app) {
  const m = /^#voice=(.+)$/.exec(location.hash);
  if (!m) return;
  history.replaceState(null, "", location.pathname + location.search);
  let preset;
  try {
    preset = importPreset(decodeURIComponent(m[1]));
  } catch {
    openSheet("Voice link", [h("p", { class: "notice", text: "This voice link is damaged. Ask for it to be sent again." })], { id: "shared-voice-sheet" });
    return;
  }
  const have = app.library.findSame(preset);
  const sheet = openSheet(have ? "You already have this voice" : "Add this voice?", [
    h("div", { class: "hero" }, h("div", { class: "hero-emoji", "aria-hidden": "true", text: preset.emoji }),
      h("p", { class: "hero-name", text: preset.name }), h("p", { class: "muted", text: describeVoice(preset).join(", ") })),
    h("div", { class: "row" },
      h("button", { class: "pill primary", type: "button", text: have ? "Use it" : "Add voice", onclick: () => {
        const saved = have && app.library.get(have.id) ? have : app.library.put({ ...preset, id: app.library.newId() });
        app.selectVoice(saved.id);
        sheet.close();
        toast(`${saved.name} is ready to use.`);
      } }),
      h("button", { class: "pill quiet", type: "button", text: "No thanks", onclick: () => sheet.close() })),
  ], { id: "shared-voice-sheet" });
}
