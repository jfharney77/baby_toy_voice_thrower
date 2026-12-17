import test from "node:test";
import assert from "node:assert/strict";
import { CALM, calmLoop } from "../../src/audio/sounds/calm.js";

test("calm loops are within the level limit and have no seam", () => {
  for (const { id, rms } of CALM) {
    const x = calmLoop(id, 48000);
    let peak = 0, jump = 0, sum = 0;
    for (let i = 0; i < x.length; i++) {
      assert.ok(Number.isFinite(x[i]), id);
      peak = Math.max(peak, Math.abs(x[i]));
      sum += x[i] * x[i];
      if (i) jump = Math.max(jump, Math.abs(x[i] - x[i - 1]));
    }
    assert.ok(peak <= 0.5, `${id} peaks at ${peak}`);
    assert.ok(Math.abs(Math.sqrt(sum / x.length) - rms) < 0.02, `${id} rms ${Math.sqrt(sum / x.length)}`);
    assert.ok(Math.abs(x[0] - x[x.length - 1]) <= jump, `${id} clicks where it loops`);
  }
});
