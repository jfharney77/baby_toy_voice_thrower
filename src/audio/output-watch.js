// Notices when a speaker goes away. Browsers that hide their outputs (most
// phones) list none, and then this stays silent.

const named = (devices) => new Set(devices.filter((d) => d.kind === "audiooutput" && d.label && !["default", "communications"].includes(d.deviceId)).map((d) => d.label));

export function lostOutputs(before, after) {
  const now = named(after);
  return [...named(before)].filter((label) => !now.has(label));
}

export async function watchOutputs(onLost) {
  const media = navigator.mediaDevices;
  if (!media || !media.enumerateDevices) return;
  let known = await media.enumerateDevices().catch(() => []);
  media.addEventListener("devicechange", async () => {
    const next = await media.enumerateDevices().catch(() => null);
    if (!next) return;
    const lost = lostOutputs(known, next);
    known = next;
    if (lost.length) onLost(lost[0]);
  });
}
