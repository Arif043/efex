// A call of the workspace's agent: the workspace turns into a phone that rings, over whatever is open.
// The agent calls for what cannot wait for the inbox (calls.py). Taken, the screen shows what it says and
// for how long the call has lasted; from there the user answers in the chat. It is the element <aios-call>.
import { markdown } from "../kit/markdown.js";
import { LitElement, html, nothing } from "../kit/vendor/lit.js";
import { icon, picture } from "./icons.js";
import { say } from "./page.js";
import { Ringer } from "./ring.js";
import { callStyles } from "./styles-call.js";
import { t } from "./texts.js";

const clock = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
const key = (kind, text, pressed) => html`<label><button type="button" class=${kind} aria-label=${t(text)} @click=${pressed}>${icon(kind === "write" ? "agent" : "phone")}</button>${t(text)}</label>`;

export class AiosCall extends LitElement {
  // call: the call that rings, as the workspace last read it, or null. run: a command of the workspace.
  // taken: the call the user is in. left: the number of a call that was declined here and may still be read as ringing.
  static properties = { call: { attribute: false }, run: { attribute: false }, taken: { state: true }, left: { state: true }, seconds: { state: true } };
  static styles = callStyles;

  constructor() {
    super();
    Object.assign(this, { call: null, taken: null, left: 0, seconds: 0, ringer: new Ringer(), timer: 0 });
  }

  // The call that rings here: none while the user is in one, and not the one they just declined.
  get rings() {
    return !this.taken && this.call && this.call.id !== this.left ? this.call : null;
  }

  willUpdate() {
    if (this.rings) this.ringer.start();
    else this.ringer.stop();
  }

  updated(changed) {
    if (this.rings && changed.has("call") && changed.get("call")?.id !== this.call.id) this.renderRoot.querySelector("button.take")?.focus();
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
    Object.assign(this, { taken: this.call, seconds: 0 });
    this.timer = setInterval(() => { this.seconds += 1; }, 1000);
    this.answer("take").catch(() => this.hang());
  }

  decline() {
    this.left = this.call.id;
    this.answer("decline").catch(() => {});
  }

  hang() {
    clearInterval(this.timer);
    this.taken = null;
  }

  reply() {
    this.hang();
    say(this, "reply");
  }

  render() {
    const call = this.taken || this.rings;
    if (!call) return nothing;
    const who = html`<header class="who"><small>${this.taken ? clock(this.seconds) : t("Incoming call")}</small><h2>${t("Agent")}</h2><p>${call.reason}</p></header>`;
    const middle = this.taken ? html`<div class="said">${markdown(call.text)}</div>` : html`<div class="face"><img src=${picture("agent")} alt=""></div>`;
    const keys = this.taken ? [key("write", "Reply in chat", () => this.reply()), key("leave", "Hang up", () => this.hang())]
      : [key("leave", "Decline", () => this.decline()), key("take", "Accept", () => this.take())];
    return html`<div class="call ${this.taken ? "" : "ringing"}" role="alertdialog" aria-modal="true" aria-label=${`${t("Incoming call")}: ${call.reason}`}>${who}${middle}<div class="keys">${keys}</div></div>`;
  }
}

if (!customElements.get("aios-call")) customElements.define("aios-call", AiosCall);
