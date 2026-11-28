// A voice memo: recorded here, turned into text by the server on this computer, put into the
// message field to read and correct. Without speech recognition the recording is attached as a file.
import { h } from "./dom.js";
import { icon } from "./icons.js";
import { t } from "./texts.js";

const stamp = () => new Date().toTimeString().slice(0, 5).replace(":", "");

export class VoiceMemo {
  // speech: the server can turn speech into text. heard: (text) => ..., kept: (file) => ..., problem: (text) => ...
  constructor(api, speech, { heard, kept, problem }) {
    Object.assign(this, { api, speech, heard, kept, problem, recorder: null });
    this.element = h("button", { type: "button", class: "quiet round mic", onclick: () => this.toggle() });
    this.paint("idle");
  }

  supported() {
    return Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  }

  paint(state) {
    const label = { idle: "Record a voice memo", recording: "Stop recording", working: "Turning speech into text" }[state];
    this.element.replaceChildren(icon(state === "recording" ? "stop" : "mic"));
    this.element.className = `quiet round mic ${state}`;
    this.element.disabled = state === "working";
    this.element.setAttribute("aria-label", t(label));
    this.element.title = t(label);
  }

  toggle() {
    return this.recorder ? this.recorder.stop() : this.start().catch(() => this.problem(t("The microphone is not available. Allow it for this page in the browser.")));
  }

  async start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const parts = [];
    this.recorder = new MediaRecorder(stream);
    this.recorder.ondataavailable = (event) => parts.push(event.data);
    this.recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      const kind = this.recorder.mimeType || "audio/webm";
      this.recorder = null;
      this.finish(new Blob(parts, { type: kind }));
    };
    this.recorder.start();
    this.paint("recording");
  }

  file(blob) {
    const ending = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
    return new File([blob], `${t("Voice memo")} ${stamp()}.${ending}`, { type: blob.type });
  }

  async finish(blob) {
    if (!this.speech) {
      this.paint("idle");
      return this.kept(this.file(blob));
    }
    this.paint("working");
    await this.api.transcribe(blob).then(({ text }) => (text ? this.heard(text) : this.problem(t("Nothing was understood."))))
      .catch((error) => { this.problem(error.message); this.kept(this.file(blob)); });
    this.paint("idle");
  }
}
