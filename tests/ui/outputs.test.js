import test from "node:test";
import assert from "node:assert/strict";
import { lostOutputs } from "../../src/audio/output-watch.js";

const out = (label, deviceId = label) => ({ kind: "audiooutput", label, deviceId });

test("only a named speaker going away counts as lost", () => {
  const phone = out("Phone"), toy = out("Toy BT");
  assert.deepEqual(lostOutputs([phone, toy], [phone]), ["Toy BT"]);
  assert.deepEqual(lostOutputs([phone], [phone, toy]), []);
  assert.deepEqual(lostOutputs([], []), []);
  assert.deepEqual(lostOutputs([out("Default - Toy BT", "default"), toy], [out("Default - Phone", "default"), toy]), []);
  assert.deepEqual(lostOutputs([{ kind: "audioinput", label: "Mic", deviceId: "m" }], []), []);
});
