import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VERSION } from "../../src/config.js";
import { agoText } from "../../src/ui/about.js";

test("the version shown matches package.json", () => {
  assert.equal(VERSION, JSON.parse(readFileSync("package.json", "utf8")).version);
});

test("check dates read naturally", () => {
  const day = 86400000, now = 100 * day;
  assert.equal(agoText(0, now), "Not done yet");
  assert.equal(agoText(now - 1000, now), "Done today");
  assert.equal(agoText(now - 1.5 * day, now), "Done yesterday");
  assert.equal(agoText(now - 3.2 * day, now), "Done 3 days ago");
  assert.equal(agoText(now - 65 * day, now), "Done 2 months ago");
});
