// The chat with an agent, as an element any page can take in:
//
//   import "<base>kit/chat.js";
//   const chat = Object.assign(document.createElement("agent-chat"), { base, tokens: { accent: "#17604a" } });
//
// It draws into its own shadow root, so its styles and those of the page never meet. What it looks
// like comes from the page as design tokens (styles.js names them). The server keeps the conversation
// under the id of this chat; this tab keeps the id and what was shown. A server may keep the chats of an account
// besides: then a new chat shows the last ones to go on with, and "Chats" all of them (history.js).
//
// Properties: base (where the app is served) · server (whom it asks, server.js; the browser's if none) · tokens (design tokens; a
// value may be a variable of the page, "var(--accent)") · welcome { title, text } · starters [texts] ·
// placeholder · context () => { label, prefix } | null (what the page shows now) · tool (text) => text
// (how a step is worded) · named, pictured (name of an app) => its title, the address of its picture · wide (the
// chat is the page itself) · closable · storage (prefix in the browser).
// Events: "done" after every answer, "close" from the close button. Methods: suggest(text), ask(text).
import { LitElement, html, nothing } from "./vendor/lit.js";
import { ChatApi } from "./api.js";
import { browser } from "./server.js";
import { addFiles, moved } from "./attach.js";
import { watch } from "./changes.js";
import { composer } from "./compose.js";
import { choices, header, menu } from "./head.js";
import { browse, listed, opened, overview, recent, refreshed } from "./history.js";
import { newId } from "./ids.js";
import { bubble, closeQuestions } from "./parts.js";
import { styles } from "./styles.js";
import { language, t } from "./texts.js";
import { sure } from "../ui/ask.js";
import { linkStyles, refresh } from "../ui/links.js";
import { answer, send } from "./turn.js";
import { stop } from "./voice.js";

const fresh = (agent = "") => ({ id: newId(), agent, messages: [] });
const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const STATE = { state: true };
const GIVEN = { attribute: false };

export class AgentChat extends LitElement {
  static styles = [linkStyles, styles];
  static properties = { base: {}, placeholder: {}, storage: {}, wide: { type: Boolean, reflect: true }, closable: { type: Boolean },
    tokens: GIVEN, welcome: GIVEN, starters: GIVEN, context: GIVEN, tool: GIVEN, named: GIVEN, pictured: GIVEN,
    agents: STATE, kept: STATE, chats: STATE, view: STATE, find: STATE, notice: STATE, files: STATE, menu: STATE, look: STATE, recording: STATE, speech: STATE, withContext: STATE };

  constructor() {
    super();
    Object.assign(this, { base: "/", server: browser, tokens: {}, welcome: {}, starters: [], agents: [], files: [], kept: false, chats: null, view: "", find: "", live: new Map(), notice: "",
      menu: null, look: null, recording: "idle", speech: false, withContext: true, state: fresh() });
    this.addEventListener("dragover", (event) => event.preventDefault());
    this.addEventListener("drop", (event) => { event.preventDefault(); addFiles(this, event.dataTransfer.files); });
    this.addEventListener("done", () => listed(this));  // an answer is out: its chat is the one used last
  }

  connectedCallback() {
    super.connectedCallback();
    this.api = new ChatApi(this.base, this.server);  // server: the one the page was handed (server.js)
    this.state = this.stored();
    this.ready = this.load();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    stop(this);  // the microphone does not stay open behind a page that is gone
    this.unwatch?.();
  }

  // Asks the server which agents there are. Resolves when the chat can be used.
  async load() {
    const info = await this.api.info().catch(() => ({ agents: [], speech: false }));
    this.speech = info.speech;
    this.kept = Boolean(info.kept);  // the server keeps the chats of this account (history.js)
    const usable = choices(info.agents).filter((agent) => agent.available).map((agent) => agent.name);
    const kept = localStorage.getItem(this.key("agent"));
    if (!usable.includes(this.state.agent)) this.state = fresh((usable.includes(kept) ? kept : usable[0]) || "");
    closeQuestions(this.state.messages);
    this.agents = choices(info.agents);
    if (!this.kept) return;
    this.unwatch?.();
    this.unwatch = watch(this.base, () => listed(this));  // the server says when a chat has got its name
    await Promise.all([refreshed(this), listed(this)]);
  }

  key(name) {
    return `${this.storage ?? this.base}chat-${name}`;
  }

  stored() {
    try {
      return { ...(JSON.parse(sessionStorage.getItem(this.key("state"))) || fresh()), busy: false };  // an answer does not outlive its page
    } catch {
      return fresh();
    }
  }

  save() {
    sessionStorage.setItem(this.key("state"), JSON.stringify(this.state));
  }

  // Whether the chat that is shown waits for its answer. Another one may, unseen (live).
  get busy() {
    return Boolean(this.state.busy);
  }

  // A turn of this chat began or ended (turn.js). While it works it is held here, also when another chat is shown.
  working(state, on) {
    state.busy = on;
    if (on) this.live.set(state.id, state); else this.live.delete(state.id);
    if (state === this.state) this.save();  // also when it begins: a page loaded anew finds its chat again
    this.requestUpdate();
  }

  get field() {
    return this.renderRoot.querySelector("textarea");
  }

  // Puts a text into the message field, for the user to complete and send.
  async suggest(text) {
    this.view = "";
    await this.updateComplete;
    this.field.value = text;
    refresh(this.field);
    this.field.focus();
  }

  // Begins a new conversation with this text, sent at once. What stands in the message field stays there.
  // Resolves to false if no agent is there to answer: one that was installed since the page was loaded is found.
  async ask(text) {
    await this.ready;
    if (!this.state.agent) await (this.ready = this.load());
    if (!this.state.agent) return false;
    if (this.state.messages.length) this.reset();
    send(this, text);
    return true;
  }

  reset(agent = this.state.agent) {
    if (!this.kept) this.api.end(this.state.id).catch(() => {});  // a kept chat can be taken up again
    this.state = fresh(agent);
    this.save();
    this.requestUpdate();
    browse(this, false);
    moved(this);
  }

  async choose(agent) {
    if (agent.name === this.state.agent) return;
    const asked = { detail: t("The new one does not know this conversation."), yes: t("Switch"), no: t("Cancel") };
    if (this.state.messages.length > 0 && !await sure(this, t("Switch the agent?"), asked)) return;
    localStorage.setItem(this.key("agent"), agent.name);
    this.reset(agent.name);
  }

  // A menu under the button that opened it. A click elsewhere or Escape closes it.
  // Shows the kept chat of this name, e.g. the run of an automation.
  async show(id) {
    await this.ready;  // a page that begins with it takes up the chat used last first
    this.view = "";
    return opened(this, id);
  }

  openMenu(anchor, items) {
    const rect = anchor.getBoundingClientRect();
    this.menu = { items, style: `top: ${rect.bottom + 6}px; left: ${Math.max(8, Math.min(rect.left, innerWidth - 248))}px` };
    const close = (event) => {
      if (event.type === "keydown" && event.key !== "Escape") return;
      if (event.type === "pointerdown" && event.composedPath().some((node) => node.classList?.contains("menu"))) return;
      this.menu = null;
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("keydown", close, true);
    };
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("keydown", close, true);
  }

  prompt(text) {
    const about = this.context?.();
    return about && this.withContext ? `${about.prefix}${text}` : text;
  }

  // What is sent before the server has said which agents there are goes out as soon as it has.
  async send() {
    await this.ready;
    return send(this);
  }

  answer(item, allow, answers) {
    return answer(this, item, allow, answers);
  }

  willUpdate(changed) {
    if (!changed.has("tokens")) return;  // design tokens become variables on the element: fillInk sets --chat-fill-ink
    for (const [name, value] of Object.entries(this.tokens || {})) this.style.setProperty(`--chat-${kebab(name)}`, value);
  }

  updated(changed) {
    const find = changed.has("view") && this.view && matchMedia("(pointer: fine)").matches && this.renderRoot.querySelector(".find");
    if (find) find.updateComplete.then(() => find.focus());  // the field draws itself first: only then is there something to type in
    const log = this.renderRoot.querySelector(".log");
    if (log && this.following !== false) log.scrollTop = log.scrollHeight;
  }

  welcomed() {
    const { title, text } = this.welcome || {};
    return html`<div class="welcome">${title ? html`<h1>${title}</h1>` : nothing}${text ? html`<p class="muted">${text}</p>` : nothing}
      <div class="starters">${(this.starters || []).map((starter) => html`<button type="button" @click=${() => this.suggest(starter)}>${starter}</button>`)}</div>
      ${recent(this)}</div>`;
  }

  render() {
    const empty = this.state.agent ? this.welcomed() : html`<div class="empty">${t("No agent is installed. The pages work without one.")}</div>`;
    const said = () => html`<div class="log">${this.state.messages.length ? this.state.messages.map((message) => bubble(message, this)) : empty}
        ${this.busy ? html`<div class="working">${t("working")}</div>` : nothing}</div>`;
    return html`<div class="chat ${this.view ? "listing" : ""}" lang=${language}>
      ${header(this)}
      ${this.view === "chats" ? overview(this) : said()}
      ${composer(this)}${menu(this)}
      ${this.look ? html`<div class="preview" role="tooltip" style=${this.look.style}>${this.look.body}</div>` : nothing}
    </div>`;
  }
}

// One page may hold several apps that each bring this file. The first one names the element.
if (!customElements.get("agent-chat")) customElements.define("agent-chat", AgentChat);
