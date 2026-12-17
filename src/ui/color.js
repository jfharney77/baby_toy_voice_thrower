// Colour choices and the contrast maths behind them. No DOM, so it runs in
// Node tests.

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance([r, g, b]) {
  const [x, y, z] = [r, g, b].map((v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * x + 0.7152 * y + 0.0722 * z;
}

export function contrast(hexA, hexB) {
  const a = luminance(rgb(hexA)), b = luminance(rgb(hexB));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function hslToHex(h, s, l) {
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

// [main, deeper, text on top] for light and dark pages.
export const ACCENTS = {
  orange: { name: "Orange", light: ["#c2410c", "#9a3412", "#ffffff"], dark: ["#f97316", "#ea580c", "#1b1917"] },
  berry: { name: "Berry", light: ["#be185d", "#9d174d", "#ffffff"], dark: ["#f472b6", "#ec4899", "#1b1917"] },
  blue: { name: "Blue", light: ["#1d4ed8", "#1e40af", "#ffffff"], dark: ["#7db4fb", "#5b9bf7", "#1b1917"] },
  green: { name: "Green", light: ["#15803d", "#166534", "#ffffff"], dark: ["#4ade80", "#22c55e", "#1b1917"] },
  violet: { name: "Violet", light: ["#6d28d9", "#5b21b6", "#ffffff"], dark: ["#b79cfc", "#a284f8", "#1b1917"] },
};
export const DIM_ACCENT = ["#8a5a1c", "#6e4514", "#ffe9c9"];

// The accent and its text at 7:1 or better.
export const highContrast = (accent, dark) => (dark ? [accent.dark[0], "#000000"] : [accent.light[1], "#ffffff"]);

const HUES = {
  normal: 22, mouse: 330, bear: 28, robot: 210, giant: 250, fairy: 300, dragon: 135, kitten: 12, puppy: 38, wizard: 265,
  baby: 195, alien: 110, ghost: 225, monster: 350, pirate: 0, duck: 48, "toy-robot": 200, walkie: 170, whisper: 280, cave: 235,
  chipmunk: 18, troll: 90, gramophone: 35, mermaid: 178, bumblebee: 52,
};

export function voiceHue(id) {
  if (id in HUES) return HUES[id];
  let x = 7;
  for (const c of String(id)) x = (x * 31 + c.charCodeAt(0)) % 360;
  return x;
}

// Two shades of a hue, both dark enough for white text.
export function tint(hue, dim = false, ratio = 4.6) {
  let l = dim ? 0.24 : 0.46;
  while (contrast(hslToHex(hue, 0.62, l), "#ffffff") < ratio) l -= 0.01;
  return [hslToHex(hue, 0.62, l), hslToHex(hue, 0.66, l * 0.76)];
}
