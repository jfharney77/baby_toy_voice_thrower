// Endless calming sounds. Each is a few seconds of generated samples whose
// end is blended into its beginning, so it loops without a seam. Plain
// arrays, no Web Audio.

function noise(seed) {
  let s = seed;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return (s >>> 0) / 2147483648 - 1;
  };
}

const lowpass = (hz, rate) => {
  const a = 1 - Math.exp((-2 * Math.PI * hz) / rate);
  let y = 0;
  return (x) => (y += a * (x - y));
};

// Blends `extra` samples past the end over the beginning.
function loop(length, extra, next) {
  const raw = new Float32Array(length + extra);
  for (let i = 0; i < raw.length; i++) raw[i] = next(i);
  const out = raw.slice(0, length);
  for (let i = 0; i < extra; i++) {
    const t = ((i / extra) * Math.PI) / 2;
    out[i] = raw[i] * Math.sin(t) + raw[length + i] * Math.cos(t);
  }
  return out;
}

const thump = (t, at, hz) => (t < at || t > at + 0.25 ? 0 : Math.sin(2 * Math.PI * hz * (t - at)) * Math.min(1, (t - at) / 0.03) * Math.exp(-(t - at) * 16));

const MAKERS = {
  rain(rate) {
    const n = noise(0x1f2e3d4c), drops = noise(0x7a6b5c4d), top = lowpass(5200, rate), low = lowpass(500, rate);
    let drop = 0;
    return loop(6 * rate, rate / 2, () => {
      const x = top(n());
      if (drops() > 1 - 60 / rate) drop = 0.5;
      drop *= 0.994;
      return x - low(x) + drop * n() * 0.5;
    });
  },
  waves(rate) {
    const n = noise(0x2468ace1), soft = lowpass(900, rate), bright = lowpass(3500, rate), length = 9 * rate;
    return loop(length, rate, (i) => {
      const swell = (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / length)) ** 1.6;
      const x = n();
      return soft(x) * (0.35 + 1.5 * swell) + bright(x) * 0.35 * swell * swell;
    });
  },
  heartbeat(rate) {
    // Silent at both ends, so it needs no blending. Pitched high enough for a small speaker.
    const out = new Float32Array(Math.round(1.05 * rate));
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      out[i] = thump(t, 0.05, 105) + 0.7 * thump(t, 0.36, 130);
    }
    return out;
  },
  shush(rate) {
    const n = noise(0x3c5a7e91), top = lowpass(5500, rate), low = lowpass(1400, rate), beat = Math.round(1.4 * rate);
    return loop(beat * 4, Math.round(rate * 0.1), (i) => {
      const t = (i % beat) / beat;
      const x = top(n());
      return (x - low(x)) * (0.12 + Math.sin(Math.PI * Math.min(1, t / 0.75)) ** 2);
    });
  },
  fan(rate) {
    const n = noise(0x5d4c3b2a), a = lowpass(420, rate), b = lowpass(900, rate);
    return loop(5 * rate, rate / 2, (i) => b(a(n())) * 3 + 0.04 * Math.sin((2 * Math.PI * 120 * i) / rate));
  },
};

export const CALM = [
  { id: "rain", name: "Rain", emoji: "🌧️", rms: 0.07 },
  { id: "waves", name: "Waves", emoji: "🌊", rms: 0.07 },
  { id: "heartbeat", name: "Heartbeat", emoji: "💗", rms: 0.08 },
  { id: "shush", name: "Shush", emoji: "🤱", rms: 0.06 },
  { id: "fan", name: "Fan", emoji: "🌀", rms: 0.07 },
];

// The finished loop at its set loudness, never above the soundboard limit.
export function calmLoop(id, rate) {
  const x = MAKERS[id](rate);
  let sum = 0, peak = 0;
  for (const v of x) {
    sum += v * v;
    peak = Math.max(peak, Math.abs(v));
  }
  const g = Math.min(CALM.find((c) => c.id === id).rms / Math.sqrt(sum / x.length), 0.48 / peak);
  for (let i = 0; i < x.length; i++) x[i] *= g;
  return x;
}
