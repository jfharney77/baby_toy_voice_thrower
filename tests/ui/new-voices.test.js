import test from "node:test";
import assert from "node:assert/strict";
import { babble, BABBLE_SECONDS } from "../../src/audio/babble.js";
import { BUILT_IN, sortVoices } from "../../src/audio/voices.js";
import { PICTURES } from "../../src/ui/pictures.js";

test("the made-up phrase is clean, soft-starting and the right length", () => {
  const x = babble(48000);
  assert.equal(x.length, Math.round(BABBLE_SECONDS * 48000));
  const peak = x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
  assert.ok(Math.abs(peak - 0.35) < 1e-3);
  assert.ok(x.every(Number.isFinite));
  assert.ok(x.slice(0, 200).every((v) => Math.abs(v) < 0.1));
});

test("voices sort by name and from low to high", () => {
  assert.ok(sortVoices(BUILT_IN, "pitch")[0].shifter.pitchRatio === 0.6);
  assert.equal(sortVoices(BUILT_IN, "name")[0].name, "Alien");
  assert.equal(sortVoices(BUILT_IN, "suggested"), BUILT_IN);
  assert.equal(new Set(PICTURES).size, 40);
});
