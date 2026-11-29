// A voice memo: recorded here, turned into text by the server on this computer, put into the message
// field to read and correct. Without speech recognition the recording is attached as a file.
// chat.recording is "idle", "recording" or "working".
import { addFiles } from "./attach.js";
import { t } from "./texts.js";

const stamp = () => new Date().toTimeString().slice(0, 5).replace(":", "");
export const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

function asFile(blob) {
  const ending = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
  return new File([blob], `${t("Voice memo")} ${stamp()}.${ending}`, { type: blob.type });
}

async function finish(chat, blob) {
  if (!chat.speech) {
    chat.recording = "idle";
    return addFiles(chat, [asFile(blob)]);
  }
  chat.recording = "working";
  await chat.api.transcribe(blob).then(({ text }) => (text ? chat.suggest(`${chat.field.value} ${text}`.trim()) : (chat.notice = t("Nothing was understood."))))
    .catch((error) => { chat.notice = error.message; addFiles(chat, [asFile(blob)]); });
  chat.recording = "idle";
}

async function start(chat) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const parts = [];
  const recorder = new MediaRecorder(stream);
  recorder.ondataavailable = (event) => parts.push(event.data);
  recorder.onstop = () => {
    stream.getTracks().forEach((track) => track.stop());
    chat.recorder = null;
    finish(chat, new Blob(parts, { type: recorder.mimeType || "audio/webm" }));
  };
  chat.recorder = recorder;
  recorder.start();
  chat.recording = "recording";
}

// One button: the first press records, the second stops.
export function toggle(chat) {
  if (chat.recorder) return chat.recorder.stop();
  return start(chat).catch(() => { chat.notice = t("The microphone is not available. Allow it for this page in the browser."); });
}
