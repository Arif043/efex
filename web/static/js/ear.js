// The user's turn in a call: the microphone listens until they have spoken and fallen silent, as on a phone,
// and hands back what was recorded, as the sound speech recognition reads (kit/sound.js). Nobody spoke: nothing
// comes back.
import { pcm, samplesOf } from "../kit/sound.js";

const LOOK_MS = 100;
const LOUD = 0.025;        // how loud a voice is, of 1; below it is the room
const SILENCE_MS = 1400;   // this long quiet after words: the user is done
const WAIT_MS = 9000;      // this long without a word: nobody speaks
const LONGEST_MS = 90000;

export const canHear = () => Boolean(navigator.mediaDevices?.getUserMedia && globalThis.MediaRecorder && (globalThis.AudioContext || globalThis.webkitAudioContext));

// How loud the microphone is now, from 0 to 1.
function loudness(meter, samples) {
  meter.getByteTimeDomainData(samples);
  return Math.sqrt(samples.reduce((sum, sample) => sum + ((sample - 128) / 128) ** 2, 0) / samples.length);
}

export class Ear {
  constructor() {
    Object.assign(this, { recorder: null, timer: 0, spoke: false });
  }

  // Watches the microphone and stops the recording when the user is done, or when nobody speaks.
  watch(stream) {
    const audio = new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    const meter = audio.createAnalyser();
    audio.createMediaStreamSource(stream).connect(meter);
    const samples = new Uint8Array(meter.fftSize);
    let [began, heard] = [Date.now(), 0];
    this.timer = setInterval(() => {
      const now = Date.now();
      if (loudness(meter, samples) > LOUD) { heard = now; this.spoke = true; }
      if (now - began > LONGEST_MS || (this.spoke ? now - heard > SILENCE_MS : now - began > WAIT_MS)) this.stop();
    }, LOOK_MS);
    return () => { clearInterval(this.timer); audio.close(); stream.getTracks().forEach((track) => track.stop()); };
  }

  // Resolves to the sound of what the user said, or to null if they said nothing or it was called off.
  async hear() {
    const recording = await this.recorded();
    return recording && pcm(await samplesOf(recording));
  }

  async recorded() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const [parts, recorder] = [[], new MediaRecorder(stream)];
    Object.assign(this, { recorder, spoke: false });
    const close = this.watch(stream);
    recorder.ondataavailable = (event) => parts.push(event.data);
    return new Promise((done) => {
      recorder.onstop = () => { close(); this.recorder = null; done(this.spoke ? new Blob(parts, { type: recorder.mimeType || "audio/webm" }) : null); };
      recorder.start();
    });
  }

  // The user is done: what was recorded so far counts.
  stop() {
    if (this.recorder?.state === "recording") this.recorder.stop();
  }

  // Nothing of it counts.
  cancel() {
    this.spoke = false;
    this.stop();
  }
}
