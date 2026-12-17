import test from "node:test";
import assert from "node:assert/strict";
import { ACCENTS, DIM_ACCENT, contrast, highContrast, tint, voiceHue } from "../../src/ui/color.js";
import { cleanSettings, loadSettings } from "../../src/settings.js";

test("every accent keeps 4.5:1 contrast with the text on it", () => {
  for (const [id, a] of Object.entries(ACCENTS)) {
    for (const [main, strong, text] of [a.light, a.dark]) {
      assert.ok(contrast(main, text) >= 4.5, `${id} ${main} ${contrast(main, text).toFixed(2)}`);
      assert.ok(contrast(strong, text) >= 4.5, `${id} ${strong} ${contrast(strong, text).toFixed(2)}`);
    }
  }
  assert.ok(contrast(DIM_ACCENT[0], DIM_ACCENT[2]) >= 4.5);
});

test("a voice's colour takes white text at every hue", () => {
  for (let hue = 0; hue < 360; hue += 3) for (const dim of [false, true]) for (const c of tint(hue, dim)) assert.ok(contrast(c, "#ffffff") >= 4.5, `${hue} ${c}`);
  assert.notEqual(voiceHue("mouse"), voiceHue("bear"));
  assert.equal(voiceHue("my-abc"), voiceHue("my-abc"));
});

test("stored settings that fail their check fall back to defaults", () => {
  const s = cleanSettings({ volume: 9, theme: "neon", textScale: 1.3, recents: ["bear", "<b>"], quietFrom: "25:00", dim: "yes" });
  assert.equal(s.volume, 0.35);
  assert.equal(s.theme, "auto");
  assert.equal(s.textScale, 1.3);
  assert.deepEqual(s.recents, []);
  assert.equal(s.quietFrom, "19:30");
  assert.equal(s.dim, false);
  assert.equal(loadSettings({ getItem: () => "{broken" }).volume, 0.35);
});

test("high contrast keeps 7:1 for text and for text on the accent", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync("styles.css", "utf8");
  for (const theme of ["light", "dark"]) {
    const block = css.match(new RegExp(`:root\\[data-contrast\\]\\[data-theme="${theme}"\\][^{]*\\{([^}]*)\\}`))[1];
    const v = (name) => block.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))[1];
    for (const bg of ["bg", "surface", "surface-2"]) for (const fg of ["text", "muted"]) assert.ok(contrast(v(bg), v(fg)) >= 7, `${theme} ${fg} on ${bg} ${contrast(v(bg), v(fg))}`);
    assert.ok(contrast(v("warn-bg"), v("warn-text")) >= 7);
    for (const [id, a] of Object.entries(ACCENTS)) {
      const [main, text] = highContrast(a, theme === "dark");
      assert.ok(contrast(main, text) >= 7, `${theme} ${id} ${contrast(main, text).toFixed(2)}`);
    }
  }
  for (let hue = 0; hue < 360; hue += 5) assert.ok(contrast(tint(hue, false, 7)[0], "#ffffff") >= 7);
});
