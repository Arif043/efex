// The ring of a call: two tones together, twice, then a pause, as a phone rings, and a hum on a device that
// can. A browser lets a page sound only after the user has touched it; before that the call rings in silence.
const TONES = [440, 480];
const EVERY_MS = 3000;
const BURSTS = [0, 0.55];  // seconds into a ring at which a burst starts
const BURST = 0.4;

export class Ringer {
  constructor() {
    this.timer = 0;
  }

  get audio() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    return this.context || (this.context = Audio ? new Audio() : null);
  }

  tone(pitch, start) {
    const { context } = this;
    const [voice, loud] = [context.createOscillator(), context.createGain()];
    voice.frequency.value = pitch;
    loud.gain.setValueAtTime(0, start);
    loud.gain.linearRampToValueAtTime(0.12, start + 0.03);
    loud.gain.setValueAtTime(0.12, start + BURST - 0.05);
    loud.gain.linearRampToValueAtTime(0, start + BURST);
    voice.connect(loud).connect(context.destination);
    voice.start(start);
    voice.stop(start + BURST);
  }

  ring() {
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([400, 150, 400]);  // a browser refuses it before the first touch
    if (!this.audio || this.audio.state !== "running") return;
    for (const at of BURSTS) for (const pitch of TONES) this.tone(pitch, this.audio.currentTime + at);
  }

  start() {
    if (this.timer) return;
    this.audio?.resume().then(() => this.ring(), () => {});
    this.timer = setInterval(() => this.ring(), EVERY_MS);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = 0;
    navigator.vibrate?.(0);
  }
}
