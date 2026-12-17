// Writes the file list and version into sw.js. Run `npm run sw` after
// changing any file the app serves; a test fails if it is out of date.

import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

export function buildSw() {
  const walk = (dir) => readdirSync(root + dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  const files = ["index.html", "styles.css", "manifest.webmanifest", ...walk("icons"), ...walk("src")].sort();
  const hash = createHash("sha256");
  for (const f of files) hash.update(f).update(readFileSync(root + f));
  const sw = readFileSync(root + "sw.js", "utf8");
  const block = `// BEGIN GENERATED\nconst VERSION = "${hash.digest("hex").slice(0, 12)}";\nconst FILES = ${JSON.stringify(files, null, 2)};\n// END GENERATED`;
  return { current: sw, next: sw.replace(/\/\/ BEGIN GENERATED[\s\S]*?\/\/ END GENERATED/, () => block) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { current, next } = buildSw();
  writeFileSync(root + "sw.js", next);
  console.log(current === next ? "sw.js is up to date" : "sw.js updated");
}
