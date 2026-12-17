// Applies the look settings to the page: theme, bedtime dim, accent, text
// size, contrast and motion. `early.js` sets the theme before first paint.

import { ACCENTS, highContrast, DIM_ACCENT, tint, voiceHue } from "./color.js";

const query = (q) => window.matchMedia(q);
const darkQuery = query("(prefers-color-scheme: dark)");
const contrastQuery = query("(prefers-contrast: more)");
const motionQuery = query("(prefers-reduced-motion: reduce)");

export function applyLook(settings) {
  const root = document.documentElement;
  const dark = settings.dim || settings.theme === "dark" || (settings.theme === "auto" && darkQuery.matches);
  root.dataset.theme = dark ? "dark" : "light";
  root.toggleAttribute("data-dim", settings.dim);
  root.toggleAttribute("data-contrast", settings.contrast === "high" || contrastQuery.matches);
  root.toggleAttribute("data-still", settings.motion === "reduced" || motionQuery.matches);
  const high = root.hasAttribute("data-contrast") && !settings.dim;
  let [main, strong, text] = settings.dim ? DIM_ACCENT : ACCENTS[settings.accent][dark ? "dark" : "light"];
  if (high) [main, text] = highContrast(ACCENTS[settings.accent], dark);
  root.style.setProperty("--accent", main);
  root.style.setProperty("--accent-strong", strong);
  root.style.setProperty("--accent-text", text);
  root.style.fontSize = settings.textScale === 1 ? "" : `${settings.textScale * 100}%`;
  const bg = getComputedStyle(root).getPropertyValue("--bg").trim();
  for (const m of document.querySelectorAll('meta[name="theme-color"]')) m.content = bg;
}

export function watchLook(settings) {
  for (const q of [darkQuery, contrastQuery, motionQuery]) q.addEventListener("change", () => applyLook(settings));
}

export const still = () => document.documentElement.hasAttribute("data-still");

export function tintTalk(el, preset, settings, on) {
  el.classList.toggle("tinted", on && settings.tint);
  const [a, b] = tint(voiceHue(preset.id), settings.dim, document.documentElement.hasAttribute("data-contrast") ? 7 : 4.6);
  el.style.setProperty("--talk-a", a);
  el.style.setProperty("--talk-b", b);
}
