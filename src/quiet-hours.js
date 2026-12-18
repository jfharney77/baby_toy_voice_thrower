// Quiet hours: a lower volume cap between two times of day, which may run
// past midnight.

const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

export function inQuietHours({ quietOn, quietFrom, quietTo }, date) {
  if (!quietOn) return false;
  const from = minutes(quietFrom), to = minutes(quietTo), now = date.getHours() * 60 + date.getMinutes();
  if (from === to) return false;
  return from < to ? now >= from && now < to : now >= from || now < to;
}

// Minutes until quiet hours begin, or null when they are off or already on.
export function quietStartsIn(settings, date) {
  if (!settings.quietOn || settings.quietFrom === settings.quietTo || inQuietHours(settings, date)) return null;
  const now = date.getHours() * 60 + date.getMinutes();
  return (minutes(settings.quietFrom) - now + 1440) % 1440;
}

const span = (m) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);

// One line for Settings: what quiet hours are doing right now.
export function quietSummary(settings, date) {
  if (!settings.quietOn) return "";
  if (settings.quietFrom === settings.quietTo) return "From and Until are the same time, so quiet hours never start. Change one of them.";
  if (inQuietHours(settings, date)) return `Quiet now, until ${settings.quietTo}.`;
  return `Starts in ${span(quietStartsIn(settings, date))}, at ${settings.quietFrom}.`;
}

export const volumeCap = (settings, date) => Math.min(settings.maxVolume, inQuietHours(settings, date) ? settings.quietMax : 1);
