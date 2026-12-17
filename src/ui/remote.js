// Settings sheet for the remote speaker: talk on this device and have the
// voice play on another one, or make this device the speaker.

import { h, openSheet, copyText } from "./dom.js";
import { linkSteps, qrCode } from "./link-parts.js";
import { shareLink } from "./share.js";
import { STATE_TEXT, cleanCode, validCode, showCode, speakerLink, remoteAvailable } from "../remote/link.js";

export function openRemote(app) {
  if (!remoteAvailable()) {
    return openSheet("Remote speaker", [
      h("p", { text: "A remote speaker lets you talk on one device and have the toy's voice play on another." }),
      h("p", { class: "notice", text: "This copy of the app is not connected to a pairing service, so the remote speaker is not available here." }),
    ], { id: "remote-sheet" });
  }
  const remote = app.remote;
  const status = h("p", { id: "remote-status", role: "status" });
  const code = h("p", { class: "big-number", id: "remote-code" });
  const link = h("input", { type: "text", readOnly: true, id: "remote-link", "aria-label": "Link for the speaker device", onfocus: (e) => e.target.select() });
  const copy = h("button", { class: "pill", type: "button", text: "Copy link", onclick: async () => {
    copy.textContent = (await copyText(link.value)) ? "Copied" : "Could not copy";
    setTimeout(() => (copy.textContent = "Copy link"), 1500);
  } });
  const share = navigator.share ? h("button", { class: "pill", type: "button", id: "remote-share", text: "Share link", onclick: () => shareLink("Toy speaker", link.value) }) : null;
  const qr = h("div", { class: "qr-holder" });
  const steps = linkSteps();
  const quality = h("p", { class: "muted", id: "remote-quality" });
  const renew = h("button", { class: "pill quiet", type: "button", text: "New code", onclick: () => {
    if (confirm("Make a new code? The speaker device will need the new link.")) remote.renew();
  } });
  const toggle = h("button", { class: "pill primary", type: "button", id: "remote-toggle", onclick: async () => {
    if (remote.on) return remote.stop();
    toggle.disabled = true;
    try {
      await app.ensureEngine();
      app.handsFree.disable();
      remote.start();
    } catch (err) {
      status.textContent = err.message;
    }
    toggle.disabled = false;
  } });
  const details = h("div", { class: "stack" },
    h("p", { class: "muted", text: "On the device that sits with the toy: connect it to the toy's speaker, point its camera at this code, and tap Start. Or open this app there, go to Settings, Remote speaker, and type the letters." }),
    qr, code, link, h("div", { class: "row" }, copy, share, renew));

  const draw = () => {
    status.textContent = remote.on ? STATE_TEXT.talker[remote.state] : "Off. Sound plays on this device.";
    status.dataset.state = remote.state;
    toggle.textContent = remote.on ? "Turn off" : "Turn on";
    details.hidden = !remote.on;
    steps.el.hidden = !remote.on;
    steps.draw(remote.state);
    quality.textContent = remote.quality ? `${remote.quality.text}.` : "";
    quality.hidden = !remote.quality;
    if (remote.on) {
      code.textContent = showCode(remote.code);
      const url = speakerLink(remote.code);
      if (link.value !== url) {
        link.value = url;
        qr.replaceChildren(qrCode(url));
      }
    }
  };
  remote.addEventListener("change", draw);
  draw();

  const input = h("input", { type: "text", id: "speaker-code-input", placeholder: "ABCD-EFGH", autocapitalize: "characters", autocomplete: "off", spellcheck: false, maxLength: 14, "aria-label": "Code from the talking device" });
  const inputError = h("p", { class: "notice", hidden: true, text: "Type the code shown on the talking device. It is eight letters and numbers." });
  const beSpeaker = h("button", { class: "pill", type: "button", id: "speaker-code-go", text: "Use as speaker", onclick: () => {
    const value = cleanCode(input.value);
    if (!validCode(value)) {
      inputError.hidden = false;
      return;
    }
    sheet.close();
    app.openSpeaker(value);
  } });

  const sheet = openSheet("Remote speaker", [
    h("p", { text: "Talk on one device and have the toy's voice play on another, anywhere with an internet connection." }),
    h("div", { class: "card" }, h("h3", { text: "Talk from this device" }), status, steps.el, quality, h("div", { class: "row" }, toggle), details),
    h("div", { class: "card" },
      h("h3", { text: "Use this device as the speaker" }),
      h("p", { class: "muted", text: "This device plays the voice and keeps its own microphone off." }),
      h("div", { class: "row" }, input, beSpeaker), inputError),
    h("p", { class: "muted", text: "The changed voice goes directly from one device to the other, encrypted. The pairing service only helps them find each other and never receives sound. Anyone who has the code can connect, so share it only with your own devices." }),
  ], { id: "remote-sheet", onClose: () => remote.removeEventListener("change", draw) });
  return sheet;
}
