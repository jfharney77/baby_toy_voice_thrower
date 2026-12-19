// Voice strip on the main screen and the full voice list.

import { toast } from "./toast.js";
import { h, openSheet } from "./dom.js";
import { chips, choice } from "./controls.js";
import { rove } from "./rove.js";
import { openDesigner } from "./designer.js";
import { MAX_FAVOURITES, importPreset, describeVoice, filterVoices, sortVoices } from "../audio/voices.js";

function voiceButton(preset, selected, onPick, role = "radio") {
  return h("button", {
    class: "voice", type: "button", role, dataset: { voice: preset.id },
    "aria-checked": role === "radio" ? String(selected) : null,
    "aria-pressed": role === "radio" ? null : String(selected),
    "aria-label": `${preset.name} voice`, tabindex: role === "radio" ? (selected ? "0" : "-1") : null,
    onclick: () => onPick(preset),
  }, h("span", { class: "emoji", text: preset.emoji, "aria-hidden": "true" }), h("span", { class: "name", text: preset.name }),
  role === "button" ? h("span", { class: "traits", text: describeVoice(preset).join(", ") }) : null);
}

export function renderVoiceStrip(app, el, onMore) {
  const current = app.preset().id;
  const ids = [...app.library.favourites];
  if (!ids.includes(current)) ids.unshift(current);
  const key = ids.join(",") + "|" + current + "|" + ids.map((id) => app.library.get(id)?.name).join(",");
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.replaceChildren(
    ...ids.map((id) => app.library.get(id)).filter(Boolean).map((p) => voiceButton(p, p.id === current, (v) => app.selectVoice(v.id))),
    h("button", { class: "voice more", type: "button", "aria-label": "All voices", onclick: onMore },
      h("span", { class: "emoji", text: "➕", "aria-hidden": "true" }), h("span", { class: "name", text: "More" })),
    h("button", { class: "voice dice", type: "button", id: "surprise", "aria-label": "Surprise me with a voice", onclick: () => {
      const others = app.library.all().filter((p) => p.id !== app.preset().id);
      app.selectVoice(others[Math.floor(Math.random() * others.length)].id);
    } }, h("span", { class: "emoji", text: "🎲", "aria-hidden": "true" }), h("span", { class: "name", text: "Surprise" }))
  );
  if (!el.dataset.watched) {
    el.dataset.watched = "true";
    rove(el, "[role=radio]", (btn) => app.selectVoice(btn.dataset.voice));
    el.addEventListener("scroll", () => fadeEdges(el), { passive: true });
    new ResizeObserver(() => fadeEdges(el)).observe(el);
  }
  // Bring the voice in use into view without moving the page.
  const chosen = el.querySelector('[aria-checked="true"]');
  if (chosen) {
    const left = chosen.offsetLeft - el.offsetLeft;
    if (left < el.scrollLeft + 20) el.scrollLeft = left - 24;
    else if (left + chosen.offsetWidth > el.scrollLeft + el.clientWidth - 20) el.scrollLeft = left + chosen.offsetWidth - el.clientWidth + 24;
  }
  fadeEdges(el);
}

// Soft edges where there is more to scroll to.
function fadeEdges(el) {
  el.dataset.more = [el.scrollLeft > 4 ? "left" : "", el.scrollLeft + el.clientWidth < el.scrollWidth - 4 ? "right" : ""].join(" ").trim();
}

const FILTER_CHIPS = [["all", "All"], ["mine", "Mine"], ["high", "High"], ["deep", "Deep"], ["effects", "Effects"]];

export function openVoices(app) {
  const grid = h("div", { class: "grid" });
  const note = h("p", { class: "muted", role: "status" });
  let filter = "all";
  const search = h("input", { class: "text-input", type: "search", id: "voice-search", placeholder: "Search, such as bear or deep", "aria-label": "Search voices", oninput: () => draw() });
  const filters = chips("Show", FILTER_CHIPS, filter, (v) => {
    filter = v;
    draw();
  });

  const order = choice("Order", [["suggested", "Suggested"], ["name", "By name"], ["pitch", "Low to high"]], app.settings.voiceSort, (v) => {
    app.settings.voiceSort = v;
    app.save();
    draw();
  }, { id: "voice-sort" });
  const recent = h("div", { class: "recent", role: "group", "aria-label": "Recently used" });

  const card = (p, current) => {
    const btn = voiceButton(p, p.id === current, (v) => {
      app.selectVoice(v.id);
      draw();
    }, "button");
    const fav = h("button", {
      class: "fav", type: "button", "aria-pressed": String(app.library.isFavourite(p.id)),
      "aria-label": `Keep ${p.name} on the main screen`, text: "⭐",
      onclick: (e) => {
        e.stopPropagation();
        const ok = app.library.toggleFavourite(p.id);
        app.refresh();
        draw();
        if (!ok) note.textContent = `The main screen holds up to ${MAX_FAVOURITES} voices. Remove a star first.`;
      },
    });
    return h("div", { class: "voice-cell" }, btn, fav);
  };

  function draw() {
    const current = app.preset();
    const list = sortVoices(filterVoices(app.library.all(), { query: search.value, filter }), app.settings.voiceSort);
    const used = app.settings.recents.map((id) => app.library.get(id)).filter(Boolean);
    recent.replaceChildren(...used.map((p) => h("button", { class: "chip", type: "button", text: `${p.emoji} ${p.name}`, dataset: { recent: p.id }, onclick: () => {
      app.selectVoice(p.id);
      draw();
    } })));
    recent.hidden = used.length < 2 || !!search.value || filter !== "all";
    grid.replaceChildren(...list.map((p) => card(p, current.id)));
    if (!list.length && filter === "mine" && !search.value) {
      grid.replaceChildren(h("div", { class: "empty" },
        h("div", { class: "art", "aria-hidden": "true", text: "🎨" }),
        h("p", { text: "You have not made a voice yet." }),
        h("button", { class: "pill", type: "button", id: "first-voice", text: "Make one now", onclick: () => openDesigner(app, app.preset(), draw) })));
    }
    note.textContent = list.length || grid.children.length ? "" : "No voice matches.";
    editBtn.textContent = current.builtIn ? "Make a voice from this one" : "Edit this voice";
    copyBtn.hidden = !!current.builtIn;
  }
  const listenBtn = h("button", { class: "pill", type: "button", id: "voice-listen", text: "🔈 Listen", onclick: () => app.listen() });
  const editBtn = h("button", { class: "pill primary", type: "button", onclick: () => openDesigner(app, app.preset(), draw) });
  const copyBtn = h("button", { class: "pill quiet", type: "button", id: "voice-copy", text: "Make a copy", onclick: () => openDesigner(app, app.preset(), draw, { copy: true }) });
  const arrangeBtn = h("button", { class: "pill quiet", type: "button", id: "voice-arrange", text: "Arrange stars", onclick: () => openArrange(app) });
  const importBtn = h("button", { class: "pill quiet", type: "button", text: "Add from a code or link", onclick: () => openImport(app, draw) });
  draw();
  openSheet("Voices", [
    h("p", { class: "muted", text: "Tap a voice to use it. Starred voices stay on the main screen." }),
    search, filters, recent, grid, note, order, h("div", { class: "row sticky" }, listenBtn, editBtn), h("div", { class: "row" }, copyBtn, arrangeBtn, importBtn),
  ], { id: "voices-sheet" });
}

// Order of the starred voices on the main screen.
function openArrange(app) {
  const list = h("div", { class: "stack" });
  const draw = (focus = null) => {
    const favs = app.library.favourites.map((id) => app.library.get(id)).filter(Boolean);
    const move = (p, by, label, text, off) => h("button", {
      class: "icon-btn", type: "button", text, disabled: off, "aria-label": `Move ${p.name} ${label}`,
      onclick: () => {
        app.library.moveFavourite(p.id, by);
        app.refresh();
        draw(`Move ${p.name} ${label}`);
      },
    });
    list.replaceChildren(...favs.map((p, i) => h("div", { class: "card row arrange" },
      h("span", { class: "emoji", "aria-hidden": "true", text: p.emoji }), h("span", { class: "grow name", text: p.name }),
      move(p, -1, "earlier", "↑", i === 0), move(p, 1, "later", "↓", i === favs.length - 1))));
    const again = focus && [...list.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === focus && !b.disabled);
    if (again) again.focus();
  };
  draw();
  openSheet("Arrange starred voices", [h("p", { class: "muted", text: "The first one here is the first on the main screen." }), list], { id: "arrange-sheet" });
}

function openImport(app, onDone) {
  const input = h("textarea", { "aria-label": "Voice code or link", placeholder: "Paste a voice code or link here" });
  const msg = h("p", { class: "muted" });
  const sheet = openSheet("Add a voice from a code or link", [
    input, msg,
    h("button", { class: "pill primary", type: "button", text: "Add voice", onclick: () => {
      try {
        const p = importPreset(input.value);
        const have = app.library.findSame(p);
        const saved = have || app.library.put({ ...p, id: app.library.newId() });
        app.selectVoice(saved.id);
        onDone();
        sheet.close();
        if (have) toast(`You already have ${have.name}. It is in use now.`);
      } catch (err) {
        msg.textContent = err.message;
      }
    } }),
  ], { id: "import-sheet" });
}
