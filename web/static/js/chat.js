// The chat of the workspace. Its agent stands one level above the apps: it hands work to their
// agents and connects the answers. A task it hands on is shown as such.
import { h, t } from "./dom.js";
import { host, post, stream } from "./host.js";

const KEY = () => `${host.base}aios-chat`;
const fresh = () => ({ id: crypto.randomUUID(), messages: [] });
// "… aios.py --root … ask crm "task"" in a tool line: the app and the task.
const HANDED = /\bask\s+([a-z][a-z0-9-]*)\s+["']?(.*?)["']?$/s;

function stored() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY())) || fresh();
  } catch {
    return fresh();
  }
}

function inline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part) => (part.startsWith("**") ? h("b", null, part.slice(2, -2))
    : part.startsWith("`") ? h("code", null, part.slice(1, -1)) : part));
}

function part(item, answer) {
  if (item.kind === "tool") {
    const handed = item.text.match(HANDED);
    return handed ? h("div", { class: "handed" }, h("small", null, `${t("handed to")} ${handed[1]}`), handed[2])
      : h("div", { class: "step" }, item.text);
  }
  if (item.kind === "ask") {
    const buttons = [h("button", { class: "primary", onclick: () => answer(item, true) }, t("Allow")), h("button", { onclick: () => answer(item, false) }, t("Deny"))];
    return h("div", { class: "note" }, t("The agent asks to run this:"), h("code", null, item.text), item.state ? null : h("div", { class: "row" }, buttons));
  }
  if (item.kind === "gate") return h("div", { class: "note" }, h("b", null, t(item.id === "open" ? "Still open" : "The check found open points. The agent takes care of them.")), h("pre", null, item.text));
  if (item.kind === "error") return h("div", { class: "note bad" }, item.text);
  if (item.kind === "agent") return h("small", { class: "by" }, `${item.text} ${t("answers")}`);
  if (item.kind === "limit") return h("small", { class: "by" }, `${item.text}: ${t("limit reached, another agent takes over")}`);
  return h("p", null, inline(item.text));
}

function bubble(message, answer) {
  if (message.role === "user") return h("div", { class: "said user" }, message.text);
  return h("div", { class: "said" }, message.parts.map((item) => part(item, answer)));
}

function add(reply, event) {
  const last = reply.parts[reply.parts.length - 1];
  if (event.kind === "text" && last?.kind === "text") last.text += event.text;
  else if (!["done", "fresh", "session"].includes(event.kind)) reply.parts.push({ ...event });
}

export class Chat {
  // done: called after every answer, so the page can look again at what is open.
  constructor(done) {
    this.done = done;
    this.state = stored();
    this.busy = false;
    this.log = h("div", { class: "log" });
    this.input = h("textarea", { rows: 1, placeholder: t("Message, e.g. a task for one of the apps"),
      onkeydown: (event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); this.send(); } } });
    this.button = h("button", { class: "primary" });
    const form = h("form", { onsubmit: (event) => { event.preventDefault(); this.busy ? post("chat/stop", { chat: this.state.id }) : this.send(); } }, this.input, this.button);
    const again = h("button", { class: "quiet", onclick: () => this.reset() }, t("New chat"));
    this.element = h("section", { class: "chat" }, h("header", null, h("h2", null, t("What should happen?")), again), this.log, form);
    this.paint();
  }

  reset() {
    post("chat/end", { chat: this.state.id }).catch(() => {});
    this.state = fresh();
    this.paint();
  }

  paint() {
    sessionStorage.setItem(KEY(), JSON.stringify(this.state));
    const answer = (item, allow) => this.answer(item, allow);
    const empty = h("p", { class: "hint" }, t("The agent of this workspace knows every app and hands the work to them."));
    this.log.replaceChildren(...(this.state.messages.length ? this.state.messages.map((message) => bubble(message, answer)) : [empty]),
      ...(this.busy ? [h("small", { class: "by" }, `${t("working")} …`)] : []));
    this.log.scrollTop = this.log.scrollHeight;
    this.button.textContent = t(this.busy ? "Stop" : "Send");
  }

  async answer(item, allow) {
    item.state = allow ? "yes" : "no";
    this.paint();
    await post("chat/answer", { chat: this.state.id, id: item.id, allow }).catch(() => {});
  }

  async send() {
    const text = this.input.value.trim();
    if (!text || this.busy) return;
    const reply = { role: "agent", parts: [] };
    this.state.messages.push({ role: "user", text }, reply);
    this.input.value = "";
    this.busy = true;
    this.paint();
    try {
      for await (const event of stream({ agent: "auto", chat: this.state.id, message: text })) { add(reply, event); this.paint(); }
    } catch (problem) {
      add(reply, { kind: "error", text: problem.message });
    }
    this.busy = false;
    this.paint();
    this.done();
  }
}
