// A call of the workspace's agent: the workspace turns into a phone that rings, over whatever is open.
// The agent calls for what cannot wait for the inbox (calls.py). Taken, the agent says what it called for and
// the two talk (conversation.js): with a voice that hears and speaks at once if the workspace has one, else
// taking turns, else in the chat. What is said stands on the screen. It is the element <aios-call>.
import { ChatApi } from "../kit/api.js";
import { browser } from "../kit/server.js";
import { markdown } from "../kit/markdown.js";
import { LitElement, html, nothing } from "../kit/vendor/lit.js";
import { WAITING, conversed } from "./conversation.js";
import { canHear } from "./ear.js";
import { icon, picture } from "./icons.js";
import { say } from "./page.js";
import { Ringer } from "./ring.js";
import { callStyles } from "./styles-call.js";
import { t } from "./texts.js";

const clock = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
const DRAWN = { write: "agent", mic: "mic" };
const key = (kind, text, pressed) => html`<label><button type="button" class=${kind} aria-label=${t(text)} @click=${pressed}>${icon(DRAWN[kind.split(" ")[0]] || "phone")}</button>${t(text)}</label>`;
// What the conversation is doing, and what the microphone button does then: first as it takes turns (talk.js),
// then with a voice that hears and speaks at once (live-talk.js).
const MODES = { speaking: ["speaks", "Interrupt"], listening: ["listens", "Done"], working: ["understands", "Microphone"], thinking: ["thinks", "Microphone"], idle: ["", "Speak"],
  connecting: ["connecting", "Microphone"], open: ["listens", "Mute"], answering: ["speaks", "Mute"], handing: ["is on it", "Mute"], muted: ["muted", "Unmute"], closed: ["the line is gone", "Microphone"] };
const line = (said) => html`<div class="line ${said.who}">${markdown(said.text)}</div>`;

export class AiosCall extends LitElement {
  // call: the call that rings, as the workspace last read it, or null. run: a command of the workspace. base: where
  // the workspace is served. taken: the call the user is in. left: the number of a call that was declined here
  // and may still be read as ringing. hears: this computer turns speech into text. voice: the provider whose model
  // talks in a call, or nothing.
  static properties = { call: { attribute: false }, run: { attribute: false }, base: {}, voice: {}, taken: { state: true }, left: { state: true },
    seconds: { state: true }, hears: { state: true } };
  static styles = callStyles;

  constructor() {
    super();
    Object.assign(this, { server: browser, call: null, taken: null, left: 0, seconds: 0, hears: false, talk: null, ringer: new Ringer(), timer: 0 });
  }

  // The call that rings here: none while the user is in one, and not the one they just declined.
  get rings() {
    return !this.taken && this.call && this.call.id !== this.left ? this.call : null;
  }

  connectedCallback() {
    super.connectedCallback();
    this.api = new ChatApi(this.base, this.server);
    this.api.info().then((info) => { this.hears = info.speech && canHear(); }, () => {});
  }

  willUpdate() {
    if (this.rings) this.ringer.start();
    else this.ringer.stop();
  }

  updated(changed) {
    if (this.rings && changed.has("call") && changed.get("call")?.id !== this.call.id) this.renderRoot.querySelector("button.take")?.focus();
    this.renderRoot.querySelector(".said")?.lastElementChild?.scrollIntoView({ block: "end" });  // the newest line is in sight
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.hang();
    this.ringer.stop();
  }

  answer(decision) {
    return this.run("call-answer", [String(this.call.id), decision]);
  }

  // The screen changes at once. A call that rang out in that moment is no call any more.
  take() {
    const call = this.call;
    Object.assign(this, { taken: call, seconds: 0 });
    this.timer = setInterval(() => { this.seconds += 1; }, 1000);
    this.answer("take").then(() => this.converse(call), () => this.hang());
  }

  // With the workspace's voice if it has one. If the provider gives no session, the call goes on taking turns.
  converse(call) {
    if (this.taken !== call) return;
    const given = { api: this.api, call, hears: this.hears, changed: () => this.requestUpdate() };
    this.talk = conversed(this.voice, given);
    this.talk.start().catch((problem) => this.slower(call, given, problem));
    this.requestUpdate();
  }

  slower(call, given, problem) {
    if (this.taken !== call) return;
    this.talk.end();
    this.talk = Object.assign(conversed("", given), { note: `${t("The live voice is not available")}: ${problem.message}` });
    this.talk.start();
    this.requestUpdate();
  }

  decline() {
    this.left = this.call.id;
    this.answer("decline").catch(() => {});
  }

  hang() {
    clearInterval(this.timer);
    this.talk?.end();
    Object.assign(this, { taken: null, talk: null });
  }

  reply() {
    this.hang();
    say(this, "reply");
  }

  // The call the user is in: what was said, what happens now, and the keys of a phone.
  talking(call) {
    const talk = this.talk || WAITING;
    const [doing, mic] = MODES[talk.mode];
    const keys = [key("write", "Reply in chat", () => this.reply()),
      talk.ear ? key(`mic ${talk.mode}`, mic, () => talk.press()) : nothing, key("leave", "Hang up", () => this.hang())];
    return html`<header class="who"><small>${clock(this.seconds)}${doing ? ` · ${t(doing)}` : ""}</small><h2>${t("Agent")}</h2><p>${call.reason}</p></header>
      <div class="said" aria-live="polite">${talk.lines.map(line)}
        ${talk.note ? html`<small>${talk.note}</small>` : nothing}
        ${talk.blocked ? html`<small>${t("The microphone is not available. Allow it for this page in the browser.")}</small>` : nothing}</div><div class="keys three">${keys}</div>`;
  }

  ringing(call) {
    return html`<header class="who"><small>${t("Incoming call")}</small><h2>${t("Agent")}</h2><p>${call.reason}</p></header>
      <div class="face"><img src=${picture("agent")} alt=""></div>
      <div class="keys">${key("leave", "Decline", () => this.decline())}${key("take", "Accept", () => this.take())}</div>`;
  }

  render() {
    const call = this.taken || this.rings;
    if (!call) return nothing;
    return html`<div class="call ${this.taken ? "" : "ringing"}" role="alertdialog" aria-modal="true" aria-label=${`${t("Incoming call")}: ${call.reason}`}>
      ${this.taken ? this.talking(call) : this.ringing(call)}</div>`;
  }
}

if (!customElements.get("aios-call")) customElements.define("aios-call", AiosCall);
