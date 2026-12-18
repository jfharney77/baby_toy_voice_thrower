import test from "node:test";
import assert from "node:assert/strict";
import { inQuietHours, volumeCap, quietStartsIn, quietSummary } from "../../src/quiet-hours.js";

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

test("minutes until quiet hours begin, across midnight, and null when off or already on", () => {
  const night = s("19:30", "07:00");
  assert.deepEqual([at(19, 15), at(19, 29), at(7), at(19, 30), at(2)].map((d) => quietStartsIn(night, d)), [15, 1, 750, null, null]);
  assert.equal(quietStartsIn(s("00:10", "06:00"), at(23, 55)), 15);
  assert.equal(quietStartsIn({ ...night, quietOn: false }, at(19, 15)), null);
  assert.equal(quietStartsIn(s("08:00", "08:00"), at(7, 50)), null);
});

test("the settings line says what quiet hours are doing, and flags hours that never start", () => {
  const night = s("19:30", "07:00");
  assert.equal(quietSummary(night, at(2)), "Quiet now, until 07:00.");
  assert.equal(quietSummary(night, at(19, 5)), "Starts in 25 min, at 19:30.");
  assert.equal(quietSummary(night, at(16, 10)), "Starts in 3 h 20 min, at 19:30.");
  assert.equal(quietSummary(night, at(17, 30)), "Starts in 2 h, at 19:30.");
  assert.match(quietSummary(s("08:00", "08:00"), at(8)), /never start/);
  assert.equal(quietSummary({ ...night, quietOn: false }, at(2)), "");
});
