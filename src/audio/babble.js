// A short made-up phrase used to try voices without the microphone: four
// open syllables with a speaking melody. Plain samples, no Web Audio.

const VOWELS = { a: [760, 1200, 2600], o: [460, 850, 2500], e: [450, 1900, 2550], u: [330, 780, 2400] };
const PHRASE = [["a", 0, 0.26, 185], ["e", 0.3, 0.22, 205], ["o", 0.58, 0.26, 190], ["a", 0.92, 0.5, 165]];
export const BABBLE_SECONDS = 1.6;

export function babble(rate) {
  const out = new Float32Array(Math.round(BABBLE_SECONDS * rate));
  for (const [vowel, at, dur, hz] of PHRASE) {
    const n = Math.round(dur * rate), from = Math.round(at * rate);
    const partials = [];
    for (let k = 1; k * hz < 3400; k++) {
      const f = k * hz;
      let g = 0;
      VOWELS[vowel].forEach((c, i) => (g += [1, 0.5, 0.2][i] / (1 + ((f - c) / 110) ** 2)));
      partials.push([k, g / Math.sqrt(k) + 0.03 / k]);
    }
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      phase += (2 * Math.PI * hz * (1.04 - 0.1 * t)) / rate;
      let s = 0;
      for (const [k, g] of partials) s += g * Math.sin(k * phase);
      out[from + i] = s * Math.min(1, i / (0.03 * rate)) * Math.min(1, (n - i) / (0.07 * rate));
    }
  }
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i] *= 0.35 / peak;
  return out;
}
