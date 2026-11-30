// The speaker of a live call: plays the agent's voice as it arrives, piece after piece without a gap, and
// falls silent at once when the user cuts in.
import { unpacked } from "./pcm.js";

const RATE = 24000;

export class Speaker {
  // changed: called when it begins to sound and when it has fallen silent.
  constructor(changed = () => {}) {
    Object.assign(this, { changed, audio: null, until: 0, sounding: new Set() });
  }

  get speaks() {
    return this.sounding.size > 0;
  }

  // Plays a piece of sound, packed as a line receives it, after what is still playing.
  play(packedSound) {
    this.audio ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)({ sampleRate: RATE });
    const samples = unpacked(packedSound);
    const piece = Object.assign(this.audio.createBufferSource(), { buffer: this.audio.createBuffer(1, samples.length, RATE) });
    piece.buffer.copyToChannel(samples, 0);
    piece.connect(this.audio.destination);
    const at = Math.max(this.audio.currentTime, this.until);
    this.until = at + piece.buffer.duration;
    piece.onended = () => this.ended(piece);
    if (!this.speaks) queueMicrotask(this.changed);
    this.sounding.add(piece);
    piece.start(at);
  }

  ended(piece) {
    if (this.sounding.delete(piece) && !this.speaks) this.changed();
  }

  // The user cut in: nothing of what was queued is said any more.
  hush() {
    const cut = [...this.sounding];
    this.sounding.clear();
    this.until = 0;
    cut.forEach((piece) => { piece.onended = null; piece.stop(); });
    if (cut.length) this.changed();
  }

  close() {
    this.hush();
    this.audio?.close().catch(() => {});
    this.audio = null;
  }
}
