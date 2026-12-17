// A small QR code encoder: bytes, medium error correction, versions 1 to 10
// (up to 213 characters), which is plenty for a link. Returns a square array
// of rows of booleans, true for dark.

// Per version: [error words per block, blocks, data words, blocks, data words]
const BLOCKS = [null, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27], [18, 4, 31], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44]];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x = (x << 1) ^ (x & 128 ? 0x11d : 0);
}
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function errorWords(data, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array(gen.length + 1).fill(0);
    gen.forEach((g, j) => {
      next[j] ^= g;
      next[j + 1] ^= mul(g, EXP[i]);
    });
    gen = next;
  }
  const rem = [...data, ...new Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const f = rem[i];
    if (f) for (let j = 0; j < gen.length; j++) rem[i + j] ^= mul(gen[j], f);
  }
  return rem.slice(data.length);
}

const layout = (v) => {
  const [ec, n1, d1, n2 = 0, d2 = 0] = BLOCKS[v];
  return { ec, sizes: [...new Array(n1).fill(d1), ...new Array(n2).fill(d2)] };
};

function codewords(bytes, version) {
  const { ec, sizes } = layout(version);
  const capacity = sizes.reduce((a, b) => a + b, 0);
  const bits = [];
  const put = (value, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push((value >> i) & 1);
  };
  put(4, 4); // byte mode
  put(bytes.length, version < 10 ? 8 : 16);
  for (const b of bytes) put(b, 8);
  for (let i = 0; i < 4 && bits.length < capacity * 8; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const words = [];
  for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let pad = 0xec; words.length < capacity; pad ^= 0xec ^ 0x11) words.push(pad);
  let at = 0;
  const blocks = sizes.map((n) => words.slice(at, (at += n)));
  const errors = blocks.map((b) => errorWords(b, ec));
  const out = [];
  for (let i = 0; i < Math.max(...sizes); i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < ec; i++) for (const e of errors) out.push(e[i]);
  return out;
}

const MASKS = [
  (r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

const bch = (value, poly, bits) => {
  let d = value << bits;
  const top = 31 - Math.clz32(poly);
  while (d && 31 - Math.clz32(d) >= top) d ^= poly << (31 - Math.clz32(d) - top);
  return (value << bits) | d;
};

function draw(words, version, mask) {
  const n = 17 + version * 4;
  const m = Array.from({ length: n }, () => new Array(n).fill(null));
  const set = (r, c, v) => {
    if (r >= 0 && c >= 0 && r < n && c < n) m[r][c] = !!v;
  };
  for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
      set(r0 + r, c0 + c, ring !== 2 && ring !== 4);
    }
  }
  for (let i = 8; i < n - 8; i++) m[6][i] = m[i][6] = i % 2 === 0;
  for (const r of ALIGN[version]) for (const c of ALIGN[version]) {
    if ((r === 6 && c === 6) || (r === 6 && c === n - 7) || (r === n - 7 && c === 6)) continue;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(r + y, c + x, Math.max(Math.abs(y), Math.abs(x)) !== 1);
  }
  // Format: medium correction is 00, then the mask number.
  const format = bch(mask, 0x537, 10) ^ 0x5412;
  for (let i = 0; i < 15; i++) {
    const bit = (format >> i) & 1;
    if (i < 6) set(i, 8, bit);
    else if (i < 8) set(i + 1, 8, bit);
    else set(n - 15 + i, 8, bit);
    if (i < 8) set(8, n - 1 - i, bit);
    else if (i === 8) set(8, 7, bit);
    else set(8, 14 - i, bit);
  }
  set(n - 8, 8, true);
  if (version >= 7) {
    const info = bch(version, 0x1f25, 12);
    for (let i = 0; i < 18; i++) {
      const bit = (info >> i) & 1, a = Math.floor(i / 3), b = n - 11 + (i % 3);
      set(a, b, bit);
      set(b, a, bit);
    }
  }
  let k = 0, up = true;
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let i = 0; i < n; i++) {
      const r = up ? n - 1 - i : i;
      for (const c of [right, right - 1]) {
        if (m[r][c] !== null) continue;
        const bit = k < words.length * 8 ? (words[k >> 3] >> (7 - (k & 7))) & 1 : 0;
        k++;
        m[r][c] = !!bit !== MASKS[mask](r, c);
      }
    }
    up = !up;
  }
  return m;
}

// Lower is easier to scan: long runs, solid squares, finder look-alikes and
// an uneven share of dark all count against a mask.
function penalty(m) {
  const n = m.length;
  let score = 0, dark = 0;
  const lines = [...m, ...m.map((_, c) => m.map((row) => row[c]))];
  for (const line of lines) {
    let run = 1;
    for (let i = 1; i <= n; i++) {
      if (i < n && line[i] === line[i - 1]) run++;
      else {
        if (run >= 5) score += run - 2;
        run = 1;
      }
    }
    const s = line.map((v) => (v ? 1 : 0)).join("");
    for (let i = 0; i + 11 <= n; i++) if (["10111010000", "00001011101"].includes(s.slice(i, i + 11))) score += 40;
  }
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (m[r][c]) dark++;
    if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) score += 3;
  }
  return score + Math.floor(Math.abs((dark / (n * n)) * 100 - 50) / 5) * 10;
}

export function qrMatrix(text) {
  const bytes = new TextEncoder().encode(text);
  const version = BLOCKS.findIndex((b, v) => v > 0 && layout(v).sizes.reduce((a, x) => a + x, 0) * 8 >= 4 + (v < 10 ? 8 : 16) + bytes.length * 8);
  if (version < 1) throw new Error("Too long for a QR code.");
  const words = codewords(bytes, version);
  let best = null, low = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const m = draw(words, version, mask);
    const p = penalty(m);
    if (p < low) [low, best] = [p, m];
  }
  return best;
}

// One SVG path covering every dark square, with the quiet border included.
export function qrSvg(text) {
  const m = qrMatrix(text);
  const size = m.length + 8;
  let d = "";
  m.forEach((row, r) => row.forEach((v, c) => v && (d += `M${c + 4} ${r + 4}h1v1h-1z`)));
  return { size, path: d };
}
