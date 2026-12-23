// One end of the remote speaker link. The "talker" sends the app's finished
// output; the "speaker" plays it. The two find each other through the pairing
// service using a shared code, then the sound travels directly between them
// (WebRTC, encrypted). The pairing service never carries audio.

import { REMOTE_SERVER } from "../config.js";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
export const CODE_LENGTH = 8;

export function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH * 2));
  let out = "";
  // Rejection sampling keeps every letter equally likely.
  for (let i = 0; out.length < CODE_LENGTH; i++) {
    if (i >= bytes.length) return newCode();
    if (bytes[i] < 248) out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

export const cleanCode = (text) => String(text || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
export const validCode = (code) => /^[A-Z0-9]{6,12}$/.test(code);
export const showCode = (code) => (code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code);

// Where the pairing service lives: this site if it runs the bundled server,
// otherwise the address in config.js. Empty means there is none.
export function signalBase(loc = location) {
  if (loc.hostname.endsWith(".github.io") || loc.protocol === "file:") return REMOTE_SERVER.replace(/\/$/, "");
  return loc.origin;
}

export const remoteAvailable = () => !!signalBase() && typeof RTCPeerConnection === "function" && typeof EventSource === "function";

// The page address to open on the device that will be the speaker.
export function speakerLink(code, loc = location) {
  return `${loc.origin}${loc.pathname}?speaker=${code}`;
}

const DEFAULT_ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }];

// States: off, joining (reaching the pairing service), waiting (other device
// not there), connecting, connected, replaced (code opened elsewhere), failed.
export class RemoteLink extends EventTarget {
  constructor({ role, code, base = signalBase(), iceServers = DEFAULT_ICE }) {
    super();
    this.role = role;
    this.code = code;
    this.base = base;
    this.iceServers = iceServers;
    this.state = "off";
    this.stream = null; // talker: what to send. speaker: what arrived.
    this.pc = null;
    this.sid = null;
    this.peerPresent = false;
    this._es = null;
    this._sendChain = Promise.resolve();
    this._recvChain = Promise.resolve();
    this._pending = [];
    this._retry = null; // talker: a new offer after a failed link
    this._relisten = null; // reaching the pairing service again
    this._lost = null; // giving up on a link that dropped while the other device was away
  }

  _set(state) {
    if (state === this.state) return;
    this.state = state;
    this.dispatchEvent(new CustomEvent("state", { detail: state }));
  }

  setStream(stream) {
    this.stream = stream;
  }

  start() {
    this.stop();
    this._set("joining");
    this._listen();
  }

  // The sound link, once made, does not need the pairing service: losing the
  // service, or finding it again after a restart, leaves a working link alone.
  get _linked() {
    return this.state === "connected" && !!this.pc;
  }

  _listen() {
    const es = new EventSource(`${this.base}/signal/${this.code}/${this.role}/events`);
    this._es = es;
    const data = (e) => {
      try {
        return JSON.parse(e.data);
      } catch {
        return {};
      }
    };
    const mine = (fn) => (e) => this._es === es && fn(e);
    es.addEventListener("hello", mine((e) => this._onPeer(!!data(e).peer)));
    es.addEventListener("peer", mine((e) => this._onPeer(!!data(e).present)));
    es.addEventListener("msg", mine((e) => {
      const m = data(e);
      this._recvChain = this._recvChain.then(() => this._onMessage(m)).catch(() => {});
    }));
    es.addEventListener("replaced", mine(() => {
      this.stop();
      this._set("replaced");
    }));
    es.onerror = mine(() => {
      if (!this._linked) this._set("joining");
      if (es.readyState === EventSource.CLOSED) {
        // The browser gave up (the service refused or is down). Try again shortly.
        es.close();
        this._es = null;
        if (!this._linked) this._set("failed");
        clearTimeout(this._relisten);
        this._relisten = setTimeout(() => this.state !== "off" && !this._es && this._listen(), 5000);
      }
    });
  }

  stop() {
    clearTimeout(this._retry);
    clearTimeout(this._relisten);
    const es = this._es;
    this._es = null;
    if (es) {
      // Say goodbye first, so the other device stops at once instead of
      // waiting for the link to time out.
      if (this.pc) {
        const sent = this._send({ type: "bye", sid: this.sid });
        Promise.race([sent, new Promise((r) => setTimeout(r, 2000))]).then(() => es.close());
      } else es.close();
    }
    this._closePc();
    this.peerPresent = false;
    this._set("off");
  }

  _onPeer(present) {
    this.peerPresent = present;
    if (!present) {
      // Also sent when the other device is only finding a restarted service.
      if (this._linked) return;
      this._closePc();
      this._set("waiting");
      return;
    }
    if (this._linked) return; // the same device back on the service; a new one says "need"
    this._set("connecting");
    if (this.role === "talker") this._offer();
    else this._send({ type: "need", sid: "" });
  }

  // The link dropped: start over if the other device is still there,
  // otherwise wait for it.
  _dropped(pc, final) {
    clearTimeout(this._lost);
    if (this.peerPresent) {
      this._set("connecting");
      // The talker starts over; the speaker waits for its new offer.
      if (final && this.role === "talker") {
        clearTimeout(this._retry);
        this._retry = setTimeout(() => this.peerPresent && this.pc === pc && this._offer(), 1000);
      }
      return;
    }
    if (final) {
      this._closePc();
      this._set("waiting");
      return;
    }
    this._set("connecting");
    this._lost = setTimeout(() => {
      if (this.pc !== pc || pc.connectionState === "connected" || this.peerPresent) return;
      this._closePc();
      this._set("waiting");
    }, 6000);
  }

  _send(msg) {
    const url = `${this.base}/signal/${this.code}/${this.role}`;
    // One at a time, so messages arrive in the order they were sent.
    this._sendChain = this._sendChain
      .then(() => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(msg) }))
      .catch(() => {});
    return this._sendChain;
  }

  _closePc() {
    clearTimeout(this._lost);
    const pc = this.pc;
    this.pc = null;
    this.sid = null;
    this._pending = [];
    if (pc) {
      pc.onicecandidate = pc.onconnectionstatechange = pc.ontrack = null;
      pc.close();
    }
    if (this.role === "speaker" && this.stream) {
      this.stream = null;
      this.dispatchEvent(new CustomEvent("stream", { detail: null }));
    }
  }

  _newPc(sid) {
    this._closePc();
    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.pc = pc;
    this.sid = sid;
    pc.onicecandidate = (e) => {
      if (e.candidate && this.pc === pc) this._send({ type: "candidate", sid, candidate: e.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      const s = pc.connectionState;
      if (s === "connected") {
        clearTimeout(this._lost);
        this._set("connected");
      } else if (s === "disconnected") this._dropped(pc, false);
      else if (s === "failed") this._dropped(pc, true);
    };
    pc.ontrack = (e) => {
      if (this.pc !== pc) return;
      // Ask for the shortest playback buffer the browser will give.
      try {
        if ("jitterBufferTarget" in e.receiver) e.receiver.jitterBufferTarget = 0;
        else if ("playoutDelayHint" in e.receiver) e.receiver.playoutDelayHint = 0;
      } catch {}
      this.stream = e.streams[0] || new MediaStream([e.track]);
      this.dispatchEvent(new CustomEvent("stream", { detail: this.stream }));
    };
    return pc;
  }

  async _offer() {
    if (!this.stream) return;
    const sid = Math.random().toString(36).slice(2, 10);
    const pc = this._newPc(sid);
    try {
      for (const track of this.stream.getAudioTracks()) pc.addTrack(track, this.stream);
      await pc.setLocalDescription(await pc.createOffer());
      if (this.pc !== pc) return;
      this._send({ type: "offer", sid, sdp: pc.localDescription.sdp });
    } catch {
      if (this.pc === pc) this._closePc();
    }
  }

  async _onMessage(m) {
    if (!m || typeof m.sid !== "string") return;
    if (m.type === "bye") {
      // The other device stopped on purpose.
      if (this.pc && m.sid === this.sid) {
        this._closePc();
        this._set("waiting");
      }
      return;
    }
    if (m.type === "need") {
      // A speaker without a link. If ours is to an earlier copy of it (a
      // reload), that one is gone; an offer already on its way will do.
      if (this.role === "talker" && (!this.pc || this._linked)) await this._offer();
      return;
    }
    if (m.type === "offer" && this.role === "speaker" && typeof m.sdp === "string") {
      const pc = this._newPc(m.sid);
      this._set("connecting");
      await pc.setRemoteDescription({ type: "offer", sdp: m.sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      if (this.pc !== pc) return;
      this._send({ type: "answer", sid: m.sid, sdp: pc.localDescription.sdp });
      await this._flushCandidates(pc);
    } else if (m.type === "answer" && this.role === "talker" && m.sid === this.sid && this.pc && typeof m.sdp === "string") {
      const pc = this.pc;
      await pc.setRemoteDescription({ type: "answer", sdp: m.sdp });
      await this._flushCandidates(pc);
    } else if (m.type === "candidate" && m.sid === this.sid && this.pc && m.candidate) {
      if (this.pc.remoteDescription) await this.pc.addIceCandidate(m.candidate).catch(() => {});
      else this._pending.push(m.candidate);
    }
  }

  async _flushCandidates(pc) {
    const list = this._pending;
    this._pending = [];
    for (const c of list) if (this.pc === pc) await pc.addIceCandidate(c).catch(() => {});
  }
}

export const STATE_TEXT = {
  talker: {
    off: "Off.",
    joining: "Reaching the pairing service…",
    waiting: "Waiting for the speaker device. Open the link on it and tap Start.",
    connecting: "Found the speaker device. Connecting…",
    connected: "Connected. Your voice plays on the speaker device.",
    replaced: "This code was opened for talking on another device, so this one stopped.",
    failed: "The pairing service cannot be reached. Trying again…",
  },
  speaker: {
    off: "Stopped.",
    joining: "Reaching the pairing service…",
    waiting: "Ready. Waiting for the talking device.",
    connecting: "Found the talking device. Connecting…",
    connected: "Connected. Sound from the talking device plays here.",
    replaced: "This code was opened as a speaker on another device, so this one stopped.",
    failed: "The pairing service cannot be reached. Trying again…",
  },
};
