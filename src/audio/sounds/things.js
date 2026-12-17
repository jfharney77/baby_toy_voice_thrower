// Everyday sounds, synthesised. Soft versions: the horn is a toy horn.

const ding = (k, at, hz, level, dur) => {
  for (const [mult, g] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) k.tone({ at, dur, freq: hz * mult, gain: [[0.025, level * g], [dur, 0]] });
};

export const THINGS = [
  { id: "doorbell", name: "Doorbell", emoji: "🔔", dur: 1.6, gain: 1, play: (k) => {
    ding(k, 0, 659, 0.45, 0.8);
    ding(k, 0.5, 523, 0.45, 1.05);
  } },
  { id: "train", name: "Train", emoji: "🚂", dur: 1.7, gain: 1.33, play: (k) => {
    for (const [at, dur] of [[0, 0.4], [0.55, 1.1]]) {
      for (const hz of [392, 466, 587]) k.tone({ at, dur, type: "triangle", freq: [[0, hz * 0.96], [0.1, hz], [dur, hz * 0.95]], gain: [[0.06, 0.2], [dur - 0.1, 0.18], [dur, 0]] });
      k.noise({ at, dur, gain: [[0.06, 0.05], [dur, 0]], filter: { type: "bandpass", freq: 1800, Q: 0.8 } });
    }
  } },
  { id: "drum", name: "Drum", emoji: "🥁", dur: 1.1, gain: 1, play: (k) => {
    for (const [at, level] of [[0, 0.5], [0.25, 0.35], [0.5, 0.5], [0.625, 0.35], [0.75, 0.55]]) {
      k.tone({ at, dur: 0.28, freq: [[0, 210], [0.28, 120]], gain: [[0.025, level], [0.28, 0]] });
      k.noise({ at, dur: 0.09, gain: [[0.025, level * 0.4], [0.09, 0]], filter: { type: "bandpass", freq: 1100, Q: 0.8 } });
    }
  } },
  { id: "horn", name: "Toy Horn", emoji: "🚗", dur: 0.9, gain: 0.8, play: (k) => {
    for (const [at, dur] of [[0, 0.2], [0.32, 0.45]]) for (const hz of [349, 440]) k.voice({ at, dur, f0: hz, formants: [[700, 2, 1], [1500, 3, 0.5]], gain: [[0.04, 0.3], [dur - 0.06, 0.3], [dur, 0]] });
  } },
  { id: "knock", name: "Knock", emoji: "🚪", dur: 0.9, gain: 1.21, play: (k) => {
    for (const at of [0, 0.25, 0.5]) {
      k.tone({ at, dur: 0.13, freq: [[0, 240], [0.13, 170]], gain: [[0.025, 0.55], [0.13, 0]] });
      k.noise({ at, dur: 0.07, gain: [[0.025, 0.35], [0.07, 0]], filter: { type: "bandpass", freq: 800, Q: 1.2 } });
    }
  } },
  { id: "clock", name: "Clock", emoji: "⏰", dur: 1.9, gain: 1, play: (k) => {
    for (let i = 0; i < 4; i++) {
      k.noise({ at: i * 0.45, dur: 0.07, gain: [[0.025, 0.35], [0.07, 0]], filter: { type: "bandpass", freq: 2200, Q: 1 } });
      k.tone({ at: i * 0.45, dur: 0.09, freq: i % 2 ? 1150 : 1500, gain: [[0.025, 0.55], [0.09, 0]] });
    }
  } },
  { id: "phone", name: "Phone", emoji: "☎️", dur: 1.7, gain: 1.52, play: (k) => {
    for (const at of [0, 0.85]) for (const hz of [880, 1109]) k.tone({ at, dur: 0.6, freq: hz, gain: [[0.04, 0.25], [0.5, 0.22], [0.6, 0]], tremolo: { rate: 20, depth: 0.8 } });
  } },
  { id: "magic", name: "Magic", emoji: "✨", dur: 1.6, gain: 0.79, play: (k) => {
    [1047, 1319, 1568, 1976, 2349, 2637].forEach((hz, i) => k.tone({ at: i * 0.11, dur: 0.75, freq: hz, gain: [[0.025, 0.28], [0.75, 0]] }));
  } },
];
