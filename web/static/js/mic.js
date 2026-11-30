// The microphone of a live call: open the whole time, so the user can cut in. The browser takes the agent's own
// voice out of what it hears (echo cancellation), else the agent would interrupt itself.
import { packed } from "./pcm.js";

const RATE = 16000;
const WORKLET = new URL("./mic-worklet.js", import.meta.url);

export class Mic {
  constructor() {
    Object.assign(this, { muted: false, audio: null, stream: null });
  }

  // heard: called with each tenth of a second of sound, packed as a line sends it. Fails where the browser keeps
  // the microphone shut.
  async open(heard) {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.audio = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ sampleRate: RATE });
    await this.audio.audioWorklet.addModule(WORKLET);
    const pieces = new AudioWorkletNode(this.audio, "pieces");
    pieces.port.onmessage = (event) => { if (!this.muted) heard(packed(event.data)); };
    this.audio.createMediaStreamSource(this.stream).connect(pieces);
  }

  close() {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.audio?.close().catch(() => {});
    Object.assign(this, { audio: null, stream: null });
  }
}
