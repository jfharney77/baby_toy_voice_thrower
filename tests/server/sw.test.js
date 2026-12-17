import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { buildSw } from "../../scripts/build-sw.js";

test("sw.js lists every served file and matches their contents (run `npm run sw`)", () => {
  const { current, next } = buildSw();
  assert.ok(current === next, "sw.js is out of date: run `npm run sw`");
  assert.ok(current.includes('"src/audio/worklets/voice-processor.js"'));
});

test("the manifest is valid, with relative paths and icons that exist", () => {
  const m = JSON.parse(readFileSync("manifest.webmanifest", "utf8"));
  assert.equal(m.display, "standalone");
  assert.equal(m.start_url, "./");
  assert.equal(m.scope, "./");
  for (const i of m.icons) assert.ok(!i.src.startsWith("/") && existsSync(i.src), i.src);
  assert.ok(m.icons.some((i) => i.purpose === "maskable"));
});
