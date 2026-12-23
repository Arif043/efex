// Sound as the server's speech recognition reads it (speech.py): 16 kHz, one channel, 16-bit numbers. The browser
// works with numbers between -1 and 1.
export const RATE = 16000;
const WORKLET = new URL("./pieces.js", import.meta.url);
const Audio = () => globalThis.AudioContext || globalThis.webkitAudioContext;

export const canListen = () => Boolean(navigator.mediaDevices?.getUserMedia && Audio() && globalThis.AudioWorkletNode);

// Samples as the body of a request.
export function pcm(samples) {
  return new Blob([Int16Array.from(samples, (sample) => Math.max(-1, Math.min(1, sample)) * 0x7fff)], { type: "audio/pcm" });
}

// A recording of the browser (webm, mp4, ogg) as samples: read, mixed to one channel and brought to 16 kHz.
export async function samplesOf(recording) {
  const reader = new (Audio())();
  const sound = await reader.decodeAudioData(await recording.arrayBuffer()).finally(() => reader.close());
  const mixer = new OfflineAudioContext(1, Math.max(1, Math.ceil(sound.duration * RATE)), RATE);
  const source = mixer.createBufferSource();
  source.buffer = sound;
  source.connect(mixer.destination);
  source.start();
  return (await mixer.startRendering()).getChannelData(0);
}

// The microphone while someone dictates: every tenth of a second of sound is handed on as samples.
export class Microphone {
  constructor() {
    Object.assign(this, { audio: null, stream: null });
  }

  // Fails where the browser keeps the microphone shut.
  async open(heard) {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.audio = new (Audio())({ sampleRate: RATE });
    await this.audio.audioWorklet.addModule(WORKLET);
    const pieces = new AudioWorkletNode(this.audio, "pieces");
    pieces.port.onmessage = (event) => heard(event.data);
    this.audio.createMediaStreamSource(this.stream).connect(pieces);
  }

  close() {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.audio?.close().catch(() => {});
    Object.assign(this, { audio: null, stream: null });
  }
}
