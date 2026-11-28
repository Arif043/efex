// The chat with an agent, as a part any page can take in.
//
//   import { Chat } from "<base>kit/chat.js";
//   const chat = new Chat(element, { base, token, tokens: { accent: "#17604a", … }, starters: […] });
//   chat.mount();
//
// It draws into a shadow root of the element, so its styles and those of the page never meet. What
// it looks like comes from the page as design tokens (see chat.css for their names and defaults).
// The server keeps the conversation under the id of this chat; this tab keeps the id and what was shown.
import { ChatApi } from "./api.js";
import { Attached } from "./attach.js";
import { h, show } from "./dom.js";
import { choices, header } from "./head.js";
import { icon } from "./icons.js";
import { add, bubble, closeQuestions } from "./parts.js";
import { language, t } from "./texts.js";
import { answer, send } from "./turn.js";
import { VoiceMemo } from "./voice.js";

const fresh = (agent = "") => ({ id: crypto.randomUUID(), agent, messages: [] });
const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

// options:
//   base, token   where the app is served and the key of this start (the chat lies at base + "api/chat")
//   tokens        design tokens, e.g. { accent, fill, fillInk, panel, sunk, ink, muted, line, radius }.
//                 A value may be a variable of the page: "var(--accent)".
//   storage       prefix of what this chat keeps in the browser, default base
//   welcome       { title, text } shown before the first message; starters: texts to begin with
//   placeholder   of the message field
//   context       () => { label, prefix } | null: what the page shows now. The label stands under the
//                 field with a checkbox, the prefix goes before the message when it is ticked.
//   onDone        after every answer. onClose: shows a close button and is called by it.
//   tool          (text) => text: how a step of the agent is worded, e.g. to name a task it handed on.
export class Chat {
  constructor(target, options) {
    this.target = target;
    this.options = { tokens: {}, starters: [], welcome: {}, ...options };
    this.api = new ChatApi(options.base, options.token);
    this.root = target.shadowRoot || target.attachShadow({ mode: "open" });
    this.agents = [];
    this.state = this.stored();
    this.busy = false;
    const problem = (text) => this.notice(text);
    this.attached = new Attached(this.api, () => this.state.id, problem);
    this.attached.watchDrop(target);
    this.voice = new VoiceMemo(this.api, false, { problem, heard: (text) => this.suggest(`${this.input.value} ${text}`.trim()),
      kept: (file) => this.attached.add([file]) });
    this.theme(this.options.tokens);
  }

  key(name) {
    return `${this.options.storage ?? this.options.base}chat-${name}`;
  }

  stored() {
    try {
      return JSON.parse(sessionStorage.getItem(this.key("state"))) || fresh();
    } catch {
      return fresh();
    }
  }

  // Design tokens become variables on the chat's element: { fillInk: "#fff" } sets --chat-fill-ink.
  theme(tokens) {
    for (const [name, value] of Object.entries(tokens)) this.target.style.setProperty(`--chat-${kebab(name)}`, value);
  }

  // How the chat stands in the page. wide: it is the page itself, its content keeps to a readable width.
  layout({ wide = false } = {}) {
    this.target.toggleAttribute("wide", wide);
  }

  // Asks the server which agents there are, then draws. Resolves when the chat stands.
  async mount() {
    const sheet = h("link", { rel: "stylesheet", href: new URL("./chat.css", import.meta.url).href });
    // An element that is not on the page yet never loads its sheet: then the chat does not wait for it.
    const styled = new Promise((done) => { sheet.onload = sheet.onerror = done; if (!this.target.isConnected) done(); });
    this.frame = h("div", { class: "chat", lang: language, "data-layer": "" });
    this.root.replaceChildren(sheet, this.frame);
    const [info] = await Promise.all([this.api.info().catch(() => ({ agents: [], speech: false })), styled]);
    this.agents = choices(info.agents);
    this.voice.speech = info.speech;
    const usable = this.agents.filter((agent) => agent.available).map((agent) => agent.name);
    const kept = localStorage.getItem(this.key("agent"));
    if (!usable.includes(this.state.agent)) this.state = fresh((usable.includes(kept) ? kept : usable[0]) || "");
    closeQuestions(this.state.messages);
    this.draw();
  }

  // Puts a text into the message field, for the user to complete and send.
  suggest(text) {
    this.input.value = text;
    this.input.focus();
  }

  save() {
    sessionStorage.setItem(this.key("state"), JSON.stringify(this.state));
  }

  reset(agent = this.state.agent) {
    this.api.end(this.state.id).catch(() => {});
    this.state = fresh(agent);
    this.save();
    this.draw();
    this.attached.moved();
  }

  choose(agent) {
    if (agent.name === this.state.agent) return;
    const talked = this.state.messages.length > 0;
    if (talked && !confirm(t("Switch the agent? The new one does not know this conversation."))) return;
    localStorage.setItem(this.key("agent"), agent.name);
    this.reset(agent.name);
  }

  form() {
    this.input = h("textarea", { rows: 1, placeholder: this.options.placeholder || t("Message to the agent"), "aria-label": t("Message"),
      onkeydown: (event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); this.send(); } } });
    this.attached.watchPaste(this.input);
    this.ticked = h("input", { type: "checkbox", checked: true });
    this.chip = h("label", { class: "check chip" });
    this.button = h("button", { class: "primary round", "aria-label": t("Send") }, icon("send"));
    const form = h("form", null, this.attached.element, h("div", { class: "compose" }, this.attached.button(), this.input,
      this.voice.supported() ? this.voice.element : null, this.button), this.chip);
    form.addEventListener("submit", (event) => { event.preventDefault(); this.busy ? this.api.stop(this.state.id) : this.send(); });
    return form;
  }

  // Built again when the agent or the model changes: what was typed stays.
  draw() {
    const draft = this.input?.value || "";
    this.log = h("div", { class: "log" });
    show(this.frame, header(this), this.log, this.form());
    this.input.value = draft;
    this.paint();
    this.showContext();
  }

  // Something went wrong beside the conversation, e.g. a file that is too large.
  notice(text) {
    show(this.chip, h("small", { class: "late", role: "alert" }, text));
  }

  // The line under the field: what the page shows now, or how to send.
  showContext() {
    if (!this.chip) return;
    const about = this.options.context?.();
    show(this.chip, about ? [this.ticked, about.label] : h("small", null, t("Enter sends, Shift+Enter starts a new line")));
  }

  welcome() {
    const { title, text } = this.options.welcome;
    const starters = this.options.starters.map((starter) => h("button", { type: "button", onclick: () => this.suggest(starter) }, starter));
    return h("div", { class: "welcome" }, title ? h("h1", null, title) : null, text ? h("p", { class: "muted" }, text) : null,
      h("div", { class: "starters" }, starters));
  }

  paint() {
    const empty = this.state.agent ? this.welcome() : h("div", { class: "empty" }, t("No agent is installed. The pages work without one."));
    const answer = (item, allow) => this.answer(item, allow);
    const file = (name) => this.api.file(this.state.id, name);
    show(this.log, this.state.messages.length ? this.state.messages.map((message) => bubble(message, answer, file)) : empty,
      this.busy ? h("div", { class: "working" }, t("working")) : null);
    this.log.scrollTop = this.log.scrollHeight;
    this.button.replaceChildren(icon(this.busy ? "stop" : "send"));
    this.button.setAttribute("aria-label", t(this.busy ? "Stop" : "Send"));
  }

  prompt(text) {
    const about = this.options.context?.();
    return about && this.ticked.checked ? `${about.prefix}${text}` : text;
  }

  send() {
    return send(this);
  }

  answer(item, allow) {
    return answer(this, item, allow);
  }
}
