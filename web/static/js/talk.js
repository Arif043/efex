// The conversation of a call: the agent speaks, the user answers by voice, the agent answers that. One at a
// time, as two people who let each other finish. What is said also stands on the screen, line by line.
// It talks to the workspace's agent in a conversation of its own, which ends with the call.
import { answered } from "./agent-turn.js";

// What the agent is told with the user's first words, so it knows it is on the phone.
const opening = (call, words) => `[You called the user on the phone about: ${call.reason}
You said: ${call.text}
The user answers by voice and hears your answer read aloud. Answer in two or three short sentences of plain speech: no lists, no Markdown, no file paths. A task for an app you still hand over as always.]

${words}`;
const later = (words) => `[Still on the phone: answer in plain, short speech.]\n\n${words}`;

export class Talk {
  // api: the chat of the workspace (kit/api.js). voice, ear: who speaks and who listens (speak.js, ear.js); ear is
  // null where the user cannot be heard. changed: called when a line or the mode changed. blocked: the browser
  // did not give the microphone.
  constructor({ api, voice, ear, call, changed }) {
    Object.assign(this, { api, voice, ear, call, changed, lines: [{ who: "agent", text: call.text }], mode: "speaking", over: false, turns: 0, blocked: false });
  }

  get chat() {
    return `call-${this.call.id}`;
  }

  set(mode) {
    if (this.over) return;
    this.mode = mode;
    this.changed();
  }

  // The agent says what it called for, then it is the user's turn.
  async start() {
    await this.voice.say(this.call.text);
    return this.listen();
  }

  // One turn of the user, then the agent's answer, then the user again. Ends when nobody speaks.
  async listen() {
    if (this.over || !this.ear) return this.set("idle");
    this.set("listening");
    const heard = await this.ear.hear().catch(() => { this.blocked = true; return null; });  // the browser keeps the microphone shut
    if (this.over || !heard) return this.set("idle");
    this.set("working");
    const { text } = await this.api.transcribe(heard).catch(() => ({ text: "" }));
    if (!text) return this.listen();
    return this.answer(text);
  }

  async answer(words) {
    this.lines.push({ who: "user", text: words });
    this.set("thinking");
    const said = await this.asked(words);
    if (this.over) return null;
    this.lines.push({ who: "agent", text: said });
    this.set("speaking");
    await this.voice.say(said);
    return this.listen();
  }

  // The agent's answer to the words.
  asked(words) {
    return answered(this.api, this.chat, this.turns++ ? later(words) : opening(this.call, words));
  }

  // The microphone button: while the user speaks it sends what was said; otherwise it gives them the turn.
  press() {
    if (this.mode === "listening") return this.ear.stop();
    if (this.mode === "speaking") this.voice.stop();  // the user cuts in: the agent stops, its turn ends by itself
    return this.mode === "idle" ? this.listen() : null;
  }

  end() {
    this.over = true;
    this.voice.stop();
    this.ear?.cancel();
    if (this.turns) this.api.end(this.chat).catch(() => {});
  }
}
