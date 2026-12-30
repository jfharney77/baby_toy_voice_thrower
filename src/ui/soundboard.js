// Soundboard sheet: tabs of large tiles, and the starred sounds of the toy in
// use, shown on the main screen.

import { h, openSheet } from "./dom.js";
import { rove } from "./rove.js";
import { slider, switchRow, choice } from "./controls.js";
import { GROUPS, findSound } from "../audio/soundboard.js";
import { apple } from "../pwa.js";
import { INSTRUMENTS } from "../audio/synth/sequencer.js";

export function timeLeft(ms) {
  const sec = Math.ceil(ms / 1000);
  return sec > 90 ? `${Math.round(sec / 60)} min` : `${sec} s`;
}

const QUICK = 4;
let lastTab = "animals";

const starred = (app) => app.toys.active.sounds.map(findSound).filter(Boolean);

export function renderQuickSounds(app, el) {
  const list = starred(app).slice(0, QUICK);
  const key = list.map((s) => s.id).join(",");
  if (el.dataset.key !== key) {
    el.dataset.key = key;
    el.replaceChildren(...list.map((s) => h("button", {
      type: "button", text: s.emoji, "aria-label": `Play ${s.name}`, dataset: { quick: s.id }, onclick: () => app.playSound(s.id),
    })));
  }
  for (const b of el.children) b.classList.toggle("playing", !!app.soundboard && app.soundboard.isPlaying(b.dataset.quick));
}

// What is playing, with a way to stop it, once the sheet is closed.
export function renderNowPlaying(app, el) {
  const list = app.soundboard.current;
  el.hidden = !list.length;
  const key = list.map((s) => s.id).join(",");
  if (el.dataset.key !== key) {
    el.dataset.key = key;
    el.replaceChildren(
      h("span", { class: "now-art", "aria-hidden": "true", text: list.map((s) => s.emoji).join(" ") }),
      h("span", { class: "grow" }, h("strong", { text: list.map((s) => s.name).join(" and ") }), h("span", { class: "now-left" })),
      h("button", { class: "pill quiet", type: "button", id: "now-stop", text: "Stop", onclick: () => app.soundboard.stopAll() }));
  }
  const left = el.querySelector(".now-left");
  if (left) left.textContent = app.soundboard.sleep ? `Stops in ${timeLeft(app.soundboard.sleepLeftMs)}` : "";
}

export function openSoundboard(app) {
  const board = app.soundboard;
  const s = app.settings;
  const grid = h("div", { class: "grid" });
  const tabs = h("div", { class: "tabs", role: "tablist" });
  const extras = h("div", { class: "stack" });
  const set = (key) => (v) => {
    s[key] = v;
    app.save();
    app.applySounds();
  };

  rove(tabs, "[role=tab]", (btn) => btn.click());

  const tile = (sound) => {
    const star = h("button", {
      class: "fav", type: "button", text: "⭐", "aria-label": `Star ${sound.name}`, "aria-pressed": String(app.toys.active.sounds.includes(sound.id)), dataset: { star: sound.id },
      onclick: () => {
        app.toys.toggleSound(sound.id);
        app.refresh();
        if (lastTab === "starred") draw();
        else star.setAttribute("aria-pressed", String(app.toys.active.sounds.includes(sound.id)));
      },
    });
    return h("div", { class: "tile-cell" }, h("button", {
      class: "tile", type: "button", dataset: { sound: sound.id, group: sound.group }, "aria-label": sound.name, onclick: () => app.playSound(sound.id),
    }, h("span", { class: "emoji", text: sound.emoji, "aria-hidden": "true" }), h("span", { class: "name", text: sound.name }), h("span", { class: "bar", "aria-hidden": "true" })), star);
  };

  const all = [{ id: "starred", name: "Starred" }, ...GROUPS];
  function draw() {
    tabs.replaceChildren(...all.map((g) => h("button", {
      class: "tab", type: "button", role: "tab", "aria-selected": String(g.id === lastTab), tabindex: g.id === lastTab ? "0" : "-1", text: g.name, dataset: { tab: g.id },
      onclick: () => {
        lastTab = g.id;
        draw();
      },
    })));
    const on = tabs.querySelector('[aria-selected="true"]');
    tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2;
    const sounds = lastTab === "starred" ? starred(app) : GROUPS.find((g) => g.id === lastTab).sounds.map((x) => findSound(x.id));
    grid.replaceChildren(...(sounds.length ? sounds.map(tile) : [h("div", { class: "empty" },
      h("div", { class: "art", "aria-hidden": "true", text: "⭐" }),
      h("p", { text: "No starred sounds yet. Tap the star on any sound to keep it here." }))]));
    extras.replaceChildren(...(lastTab === "songs" ? [
      h("div", { class: "row" }, h("button", { class: "pill", type: "button", id: "play-all", text: "▶ Play all songs", onclick: () => {
        app.freeSpeaker();
        board.startAll();
      } })),
      switchRow("Repeat", s.songRepeat, set("songRepeat"), { id: "song-repeat" }),
      choice("Speed of the next song", [["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]], s.songSpeed, set("songSpeed"), { id: "song-speed" }),
      choice("Instrument for the next song", Object.entries(INSTRUMENTS).map(([id, i]) => [id, i.name]), s.songInstrument, set("songInstrument"), { id: "song-instrument" }),
    ] : []));
    if (lastTab === "songs" || lastTab === "calm") {
      extras.append(choice("Stop after", [[0, "Never"], [15, "15 min"], [30, "30 min"], [60, "1 hour"]], s.sleepMinutes, (v) => {
        set("sleepMinutes")(v);
        board.setSleep(board.current.length ? v : 0); // otherwise it starts with the next sound
      }, { id: "sleep-choice" }), sleepNote);
    }
    if (lastTab === "calm") extras.append(h("p", { class: "muted", id: "calm-note", text: apple()
      ? "With the screen on, calm sounds play until you stop them. When it locks, or you open another app, an iPhone or iPad may stop them, and this app cannot prevent that. To be sure, leave the screen on. The microphone always turns off."
      : "Calm sounds carry on with the screen off or in another app until you stop them. The microphone always turns off." }));
    onChange();
  }

  const sleepNote = h("p", { class: "muted", id: "sleep-note" });
  const stop = h("button", { class: "pill", type: "button", id: "sounds-stop", text: "⏹ Stop", onclick: () => board.stopAll() });

  // Fills each playing tile's bar; runs only while something is playing.
  let frame = 0;
  const tick = () => {
    frame = 0;
    let any = false;
    for (const t of grid.querySelectorAll(".tile.playing")) {
      any = true;
      t.style.setProperty("--p", board.progressOf(t.dataset.sound).toFixed(3));
    }
    if (any) frame = requestAnimationFrame(tick);
  };
  function onChange() {
    stop.hidden = !board.anyPlaying;
    sleepNote.textContent = board.sleep ? `Fades out and stops in ${timeLeft(board.sleepLeftMs)}. Keep this page open.`
      : s.sleepMinutes ? `Songs and calm sounds stop ${s.sleepMinutes === 60 ? "1 hour" : `${s.sleepMinutes} min`} after they start, every time.` : "";
    for (const t of grid.querySelectorAll(".tile")) {
      const on = board.isPlaying(t.dataset.sound);
      t.classList.toggle("playing", on);
      if (!on) t.style.removeProperty("--p");
    }
    if (!frame) tick();
  }
  board.addEventListener("change", onChange);
  draw();
  const level = slider("Sound level", { min: 0, max: 1, step: 0.05, value: s.soundLevel, id: "sound-level", format: (v) => `${Math.round(v * 100)}%` }, set("soundLevel"));
  openSheet("Sounds", [
    tabs, grid, extras, level,
    h("p", { class: "muted", text: "These play through the toy without the microphone. The first four starred sounds also sit under the Talk button." }),
    app.toys.toys.length > 1 ? h("p", { class: "muted", id: "sounds-toy", text: `Stars are kept for each toy. These are for ${app.toys.active.name}.` }) : null,
    h("div", { class: "sticky-stop" }, stop),
  ], { id: "sounds-sheet", onClose: () => {
    board.removeEventListener("change", onChange);
    cancelAnimationFrame(frame);
  } });
  draw(); // now that it has a size, bring the open tab into view
}
