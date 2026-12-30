// Tells the phone what the page's sound is for, where the browser supports it
// (Safari). "playback" is for music: it asks to keep playing with the screen
// off, but the microphone does not work with it. "auto" is the usual state.

export function setAudioSession(type) {
  try {
    if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type;
  } catch {
    // Not allowed here; the sound plays as before.
  }
}

// The name and Stop button the phone shows for what is playing, for example on
// the lock screen. Null takes them away.
let shown = null;
export function showPlaying(name, stop) {
  if (!navigator.mediaSession || name === shown) return;
  shown = name;
  try {
    navigator.mediaSession.metadata = name ? new MediaMetadata({ title: name, artist: "Toy Voice" }) : null;
    for (const action of ["pause", "stop"]) navigator.mediaSession.setActionHandler(action, name ? stop : null);
  } catch {
    // An action this browser does not know.
  }
}
