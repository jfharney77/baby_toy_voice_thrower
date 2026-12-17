import test from "node:test";
import assert from "node:assert/strict";
import { BUILT_IN, VoiceLibrary, filterVoices } from "../../src/audio/voices.js";

const ids = (o) => filterVoices(BUILT_IN, o).map((p) => p.id);

test("search matches names and descriptions; filters combine with it", () => {
  assert.equal(ids({}).length, BUILT_IN.length);
  assert.deepEqual(ids({ query: "kitt" }), ["kitten"]);
  assert.ok(ids({ query: "deep" }).includes("bear"));
  assert.ok(!ids({ query: "deep" }).includes("mouse"));
  assert.deepEqual(ids({ filter: "mine" }), []);
  assert.ok(ids({ filter: "deep", query: "echoing" }).includes("giant"));
  assert.deepEqual(ids({ filter: "high", query: "bear" }), []);
});

test("starred voices can be moved, within the ends", () => {
  const lib = new VoiceLibrary();
  lib.moveFavourite("bear", -1);
  assert.deepEqual(lib.favourites, ["normal", "bear", "mouse", "robot"]);
  lib.moveFavourite("normal", -1);
  lib.moveFavourite("robot", 1);
  assert.deepEqual(lib.favourites, ["normal", "bear", "mouse", "robot"]);
});
