import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { BUILT_IN, describeVoice } from "../../src/audio/voices.js";

const words = (id) => describeVoice(BUILT_IN.find((p) => p.id === id));

test("voices are described by how they sound", () => {
  assert.deepEqual(words("normal"), ["natural"]);
  assert.deepEqual(words("bear"), ["deep", "big"]);
  assert.ok(words("robot").includes("buzzy"));
  assert.ok(words("cave").includes("echoing"));
  assert.ok(words("whisper").includes("breathy"));
  for (const p of BUILT_IN) assert.ok(describeVoice(p).length <= 3, p.id);
});

test("the page uses the drawn icon and every size exists", () => {
  const html = readFileSync("index.html", "utf8");
  assert.match(html, /icons\/icon\.svg/);
  assert.doesNotMatch(html, /rel="icon" href="data:/);
  for (const n of [180, 192, 512]) {
    const png = readFileSync(`icons/icon-${n}.png`);
    assert.equal(png.readUInt32BE(16), n);
  }
  assert.ok(existsSync("icons/icon.svg"));
});
