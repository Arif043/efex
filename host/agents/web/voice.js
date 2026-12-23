// Speaking instead of typing. Where the server has speech recognition the words stand in the message field
// while they are spoken, to read and correct (dictation.js); the sound is written down on this computer and
// not kept. Without it a voice memo is recorded and attached as a file.
// chat.recording is "idle", "recording" or "working".
import { addFiles } from "./attach.js";
import { Dictation } from "./dictation.js";
import { Microphone, canListen, pcm } from "./sound.js";
import { t } from "./texts.js";
import { refresh } from "../ui/links.js";

const stamp = () => new Date().toTimeString().slice(0, 5).replace(":", "");
const canMemo = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
const dictates = (chat) => chat.speech && canListen();
export const canRecord = (chat) => dictates(chat) || canMemo();

function asFile(blob) {
  const ending = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
  return new File([blob], `${t("Voice memo")} ${stamp()}.${ending}`, { type: blob.type });
}

// The memo: recorded as a whole, then attached.
async function memo(chat) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const parts = [];
  const recorder = new MediaRecorder(stream);
  recorder.ondataavailable = (event) => parts.push(event.data);
  const over = new Promise((done) => { recorder.onstop = done; });
  recorder.start();
  return async () => {
    recorder.stop();
    await over;
    stream.getTracks().forEach((track) => track.stop());
    await addFiles(chat, [asFile(new Blob(parts, { type: recorder.mimeType || "audio/webm" }))]);
  };
}

// What was understood so far, after what stood in the field before.
function written(chat, before, text) {
  const field = chat.field;
  if (!field) return;
  field.value = [before, text].filter(Boolean).join(" ");
  field.scrollTop = field.scrollHeight;
  refresh(field);
}

// The dictation: heard piece by piece, written as it is understood.
async function dictate(chat) {
  const before = chat.field.value.trim();
  chat.api.transcribe(new Blob([])).catch(() => {});  // no sound: the server loads its model while the first words are spoken
  const microphone = new Microphone();
  const dictation = new Dictation({ hear: (samples) => chat.api.transcribe(pcm(samples)).then(({ text }) => text),
    shown: (text) => written(chat, before, text), broke: () => stop(chat) });
  await microphone.open((piece) => dictation.heard(piece)).catch((error) => { microphone.close(); throw error; });
  return async () => {
    microphone.close();
    const text = await dictation.end().catch((error) => { chat.notice = error.message; return dictation.text; });
    written(chat, before, text);
    if (!text && !chat.notice) chat.notice = t("Nothing was understood.");
  };
}

async function start(chat) {
  chat.notice = "";
  chat.recording = "working";  // until the browser gave the microphone
  const starting = (dictates(chat) ? dictate(chat) : memo(chat));
  chat.finish = await starting.catch(() => null);
  chat.recording = chat.finish ? "recording" : "idle";
  if (!chat.finish) chat.notice = t("The microphone is not available. Allow it for this page in the browser.");
}

// Ends what is being recorded. Resolves when its words stand in the field, or its file is attached.
export async function stop(chat) {
  const finish = chat.finish;
  if (!finish) return chat.stopping;
  chat.finish = null;
  chat.recording = "working";
  chat.stopping = finish().finally(() => { chat.recording = "idle"; });
  return chat.stopping;
}

// One button: the first press listens, the second stops.
export function toggle(chat) {
  return chat.finish ? stop(chat).then(() => chat.field?.focus()) : start(chat);
}
