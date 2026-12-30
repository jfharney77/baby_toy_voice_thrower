import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(".github/workflows/test.yml", "utf8");

test("the site is published only from main, after the tests", () => {
  const job = workflow.slice(workflow.indexOf("\n  publish:"));
  assert.match(job, /needs: test\n/);
  assert.match(job, /if: github\.event_name == 'push' && github\.ref == 'refs\/heads\/main'/);
  assert.doesNotMatch(workflow.slice(0, workflow.indexOf("\n  publish:")), /deploy-pages|pages: write/);
});

test("everything the app serves is published", () => {
  const copied = /cp -r (.+) _site\//.exec(workflow)[1].split(" ");
  const files = JSON.parse(/const FILES = (\[[\s\S]*?\]);/.exec(readFileSync("sw.js", "utf8"))[1]);
  for (const f of ["sw.js", ...files]) assert.ok(copied.includes(f.split("/")[0]), f);
});
