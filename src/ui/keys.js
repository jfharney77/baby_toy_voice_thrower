// Keyboard shortcuts for the main screen. Quiet while a sheet is open or
// while typing.

const typing = (el) => el && el.closest && el.closest("input:not([type=range]):not([type=checkbox]), textarea, select, [contenteditable]");

export function bindKeys({ active, press, release, pickVoice, openSounds }) {
  let held = false;
  document.addEventListener("keydown", (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    if (!active() || document.querySelector("dialog[open]")) return;
    // Buttons and switches use Space themselves.
    if (e.key === " " && !(e.target.closest && e.target.closest("button, input, a"))) {
      e.preventDefault();
      held = true;
      press();
    } else if (/^[1-6]$/.test(e.key)) pickVoice(Number(e.key) - 1);
    else if (e.key.toLowerCase() === "s") openSounds();
  });
  document.addEventListener("keyup", (e) => {
    if (e.key !== " " || !held) return;
    held = false;
    release();
  });
}
