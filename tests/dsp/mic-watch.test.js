import test from "node:test";
import assert from "node:assert/strict";
import { MicWatch } from "../../src/audio/mic-watch.js";

const feed = (w, peaks, { talking = true, from = 0, step = 100 } = {}) => peaks.map((p, i) => w.update(p, talking, from + i * step));

test("shouting is noticed, lingers, then clears; normal speech is not", () => {
  const w = new MicWatch();
  assert.ok(feed(w, Array(50).fill(0.6)).every((s) => s === "ok"));
  assert.equal(feed(w, [1, 1, 1], { from: 5000 }).at(-1), "loud");
  assert.equal(w.update(0.3, true, 6000), "loud");
  assert.equal(w.update(0.3, true, 9000), "ok");
});

test("silence shows after two seconds of talking, and speech clears it", () => {
  const w = new MicWatch();
  const s = feed(w, Array(25).fill(0.001));
  assert.equal(s[15], "ok");
  assert.equal(s[21], "silent");
  assert.equal(w.update(0.2, true, 2600), "ok");
  assert.equal(w.update(0, true, 9000), "ok"); // a pause in speech is fine
  assert.equal(w.update(0, false, 9100), "ok");
});
