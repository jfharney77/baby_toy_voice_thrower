import test from "node:test";
import assert from "node:assert/strict";
import { inQuietHours, volumeCap } from "../../src/quiet-hours.js";

const at = (h, m = 0) => new Date(2026, 0, 5, h, m);
const s = (quietFrom, quietTo, more = {}) => ({ quietOn: true, quietFrom, quietTo, quietMax: 0.4, maxVolume: 1, ...more });

test("quiet hours run past midnight, include their start and exclude their end", () => {
  const night = s("19:30", "07:00");
  assert.deepEqual([at(19, 29), at(19, 30), at(23), at(2), at(6, 59), at(7)].map((d) => inQuietHours(night, d)), [false, true, true, true, true, false]);
  const nap = s("13:00", "15:00");
  assert.deepEqual([at(12, 59), at(13), at(15)].map((d) => inQuietHours(nap, d)), [false, true, false]);
  assert.equal(inQuietHours(s("08:00", "08:00"), at(8)), false);
  assert.equal(inQuietHours({ ...night, quietOn: false }, at(2)), false);
});

test("the lower of the two caps wins", () => {
  assert.equal(volumeCap(s("19:30", "07:00"), at(2)), 0.4);
  assert.equal(volumeCap(s("19:30", "07:00", { maxVolume: 0.3 }), at(2)), 0.3);
  assert.equal(volumeCap(s("19:30", "07:00", { maxVolume: 0.8 }), at(12)), 0.8);
});
