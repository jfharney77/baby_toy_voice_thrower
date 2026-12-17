// Quiet hours: a lower volume cap between two times of day, which may run
// past midnight.

const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

export function inQuietHours({ quietOn, quietFrom, quietTo }, date) {
  if (!quietOn) return false;
  const from = minutes(quietFrom), to = minutes(quietTo), now = date.getHours() * 60 + date.getMinutes();
  if (from === to) return false;
  return from < to ? now >= from && now < to : now >= from || now < to;
}

export const volumeCap = (settings, date) => Math.min(settings.maxVolume, inQuietHours(settings, date) ? settings.quietMax : 1);
