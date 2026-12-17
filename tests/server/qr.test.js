import test from "node:test";
import assert from "node:assert/strict";
import { qrMatrix } from "../../src/remote/qr.js";
import { rateLink, readStats, stepsDone } from "../../src/remote/quality.js";

// Reads a medium-correction code back from its squares, checking the error
// words as it goes. Written from the standard, apart from the encoder.
const LAYOUT = { 1: [10, [16]], 2: [16, [28]], 3: [26, [44]], 4: [18, [32, 32]], 5: [24, [43, 43]], 6: [16, [27, 27, 27, 27]], 7: [18, [31, 31, 31, 31]], 8: [22, [38, 38, 39, 39]], 9: [22, [36, 36, 36, 37, 37]], 10: [26, [43, 43, 43, 43, 44]] };
const ALIGN = { 1: [], 2: [18], 3: [22], 4: [26], 5: [30], 6: [34], 7: [22, 38], 8: [24, 42], 9: [26, 46], 10: [28, 50] };
function read(m) {
  const n = m.length, v = (n - 17) / 4;
  const centres = v > 1 ? [6, ...ALIGN[v]] : [];
  const reserved = (r, c) => {
    if (r === 6 || c === 6 || (r < 9 && c < 9) || (r < 9 && c >= n - 8) || (r >= n - 8 && c < 9)) return true;
    if (v >= 7 && ((r < 6 && c >= n - 11) || (c < 6 && r >= n - 11))) return true;
    return centres.some((y) => centres.some((x) => !((y === 6 && x === 6) || (y === 6 && x === n - 7) || (y === n - 7 && x === 6)) && Math.abs(r - y) < 3 && Math.abs(c - x) < 3));
  };
  let f = 0;
  for (const [r, c] of [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]]) f = (f << 1) | (m[r][c] ? 1 : 0);
  f ^= 0x5412;
  assert.equal(f >> 13, 0, "medium correction");
  const mask = (f >> 10) & 7;
  const flip = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => ((r * c) % 2) + ((r * c) % 3), (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2][mask];
  const bits = [];
  let up = true;
  for (let x = n - 1; x > 0; x -= 2) {
    if (x === 6) x--;
    for (let i = 0; i < n; i++) for (const c of [x, x - 1]) {
      const r = up ? n - 1 - i : i;
      if (!reserved(r, c)) bits.push(m[r][c] !== (flip(r, c) === 0) ? 1 : 0);
    }
    up = !up;
  }
  const words = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  const [ec, sizes] = LAYOUT[v];
  const blocks = sizes.map(() => []);
  let k = 0;
  for (let i = 0; i < Math.max(...sizes); i++) sizes.forEach((s, b) => i < s && blocks[b].push(words[k++]));
  const data = blocks.flatMap((b) => [...b]);
  for (let i = 0; i < ec; i++) blocks.forEach((b) => b.push(words[k++]));
  const gmul = (a, b) => { let p = 0; for (; b; b >>= 1, a = (a << 1) ^ (a & 128 ? 0x11d : 0)) if (b & 1) p ^= a; return p; };
  for (const b of blocks) for (let i = 0, x = 1; i < ec; i++, x = gmul(x, 2)) assert.equal(b.reduce((s, w) => gmul(s, x) ^ w, 0), 0, "error words check out");
  const all = data.map((w) => w.toString(2).padStart(8, "0")).join("");
  assert.equal(all.slice(0, 4), "0100");
  const head = v < 10 ? 12 : 20, len = parseInt(all.slice(4, head), 2);
  return new TextDecoder().decode(Uint8Array.from({ length: len }, (_, i) => parseInt(all.slice(head + i * 8, head + i * 8 + 8), 2)));
}

test("QR codes of every size read back as the text that went in", () => {
  for (const len of [5, 14, 20, 40, 62, 84, 106, 122, 152, 180, 213]) {
    const text = ("https://example.org/toy/?speaker=ABCD2345&x=" + "abcXYZ789-".repeat(30)).slice(0, len);
    assert.equal(read(qrMatrix(text)), text, `length ${len}`);
  }
  assert.throws(() => qrMatrix("x".repeat(214)), /Too long/);
});

test("connection quality and steps", () => {
  assert.equal(rateLink({ rttMs: 40, loss: 0 }).word, "Good");
  assert.equal(rateLink({ rttMs: 200, loss: 0 }).word, "Fair");
  assert.equal(rateLink({ rttMs: 40, loss: 0.05 }).word, "Fair");
  assert.equal(rateLink({ rttMs: 900, loss: 0 }).word, "Poor");
  const s = readStats([{ type: "candidate-pair", state: "succeeded", nominated: true, currentRoundTripTime: 0.05 }, { type: "inbound-rtp", kind: "audio", packetsReceived: 190, packetsLost: 30, audioLevel: 0.2 }], { got: 100, lost: 20 });
  assert.equal(s.rttMs, 50);
  assert.equal(s.loss, 0.1);
  assert.deepEqual(["off", "joining", "waiting", "connecting", "connected", "failed"].map(stepsDone), [0, 0, 1, 2, 3, 0]);
});
