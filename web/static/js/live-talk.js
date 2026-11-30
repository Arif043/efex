// The conversation of a call with a voice that hears and speaks at once: the microphone stays open, the
// agent answers within a breath, and the user may cut in. What needs the apps the voice hands over to the
// workspace's agent, goes on talking, and tells the result when it is there.
// It is used like the slower conversation that takes turns (talk.js): lines, mode, start, press, end.
import { answered } from "./agent-turn.js";

const BEGIN = "[The user has taken the call. Greet them briefly and say why you called.]";
const task = (words) => `[The user asks this on the phone. Do it as always, then answer in a few plain sentences without lists or Markdown: they are read aloud.]\n\n${words}`;

export class LiveTalk {
  // api: the chat of the workspace. opened: asks the server for a session with the provider. line, mic, speaker:
  // the way to the provider, in and out (lines.js, mic.js, speaker.js). changed: called when something to show changed.
  constructor({ api, opened, line, mic, speaker, call, changed }) {
    Object.assign(this, { api, opened, line, mic, speaker, call, changed, lines: [], ear: mic, blocked: false, over: false, live: false, lost: false, handed: 0 });
    speaker.changed = () => this.changed();
  }

  get chat() {
    return `call-${this.call.id}`;
  }

  // What the conversation is doing, by what matters most to the user.
  get mode() {
    if (this.lost) return "closed";
    if (!this.live) return "connecting";
    if (this.mic.muted) return "muted";
    return this.speaker.speaks ? "answering" : this.handed ? "handing" : "open";
  }

  // Fails if no session can be had; whoever holds the call then talks the slower way.
  async start() {
    await this.line.open(await this.opened(), this);
    if (this.over) return this.line.close();
    await this.mic.open((sound) => this.line.sound(sound)).catch(() => { this.blocked = true; });
    this.live = true;
    this.line.tell(BEGIN);
    return this.changed();
  }

  // What the line hears (see lines.js).
  sound(packed) {
    if (!this.over) this.speaker.play(packed);
  }

  // Pieces of one turn grow one line; who speaks next begins a new one.
  said(who, words) {
    const last = this.lines.at(-1);
    if (last?.who === who) last.text += words;
    else this.lines.push({ who, text: words.trimStart() });
    this.changed();
  }

  cutIn() {
    this.speaker.hush();
  }

  // The voice hands a task over. It hears at once that the work began, and the result as soon as it is there.
  async task(given) {
    this.line.done(given, "Started. The result follows as a message in square brackets.");
    this.handed += 1;
    this.changed();
    const result = await answered(this.api, this.chat, task(given.words));
    this.handed -= 1;
    if (this.over) return;
    this.line.tell(`[Result of the task you handed over: ${result}]`);
    this.changed();
  }

  closed() {
    this.lost = !this.over;
    this.changed();
  }

  // The microphone button: the user's side goes silent, or is heard again.
  press() {
    this.mic.muted = !this.mic.muted;
    this.changed();
  }

  end() {
    this.over = true;
    this.line.close();
    this.mic.close();
    this.speaker.close();
    this.api.end(this.chat).catch(() => {});
  }
}
