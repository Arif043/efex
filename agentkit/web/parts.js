// How the parts of a chat message are drawn: text, folded steps, questions, errors.
import { h } from "./dom.js";
import { previewed } from "./preview.js";
import { markdown } from "./markdown.js";
import { t } from "./texts.js";

const ASKED = { yes: "allowed", no: "denied", closed: "not answered" };

function question(item, answer) {
  const buttons = [h("button", { class: "primary", onclick: () => answer(item, true) }, t("Allow")),
    h("button", { onclick: () => answer(item, false) }, t("Deny"))];
  return h("div", { class: "ask" }, h("div", null, t("The agent asks to run this:")),
    h("div", { class: "tool", title: item.text }, item.text),
    h("div", { class: "row" }, item.state ? h("small", null, t(ASKED[item.state])) : buttons));
}

// What the check after an answer found. The agent gets one round to fix it; what stays is shown as open.
function gate(item) {
  const title = item.open ? "Still open after the correction" : "The check found errors. The agent corrects them.";
  return h("div", { class: `gate ${item.open ? "open" : ""}` }, h("b", null, t(title)), h("pre", null, item.text));
}

function part(item, answer) {
  if (item.kind === "gate") return gate(item);
  if (item.kind === "by") return h("div", { class: "by" }, h("span", { class: `logo ${item.logo}`, "aria-hidden": "true" }), item.text);
  if (item.kind === "limit") return h("div", { class: "note" }, `${item.text}: ${t("limit reached. Another agent takes over.")}`);
  if (item.kind === "ask") return question(item, answer);
  if (item.kind === "tool") return h("div", { class: "tool", title: item.text }, item.text);
  if (item.kind === "error") return h("div", { class: "msg error" }, item.text);
  return markdown(item.text);
}

// The commands an agent ran are detail: folded into one line, open on request.
function steps(tools) {
  const last = tools[tools.length - 1].text;
  return h("details", { class: "steps" }, h("summary", null, `${tools.length} ${t(tools.length === 1 ? "step" : "steps")} · ${last}`),
    tools.map((item) => h("div", { class: "tool", title: item.text }, item.text)));
}

function grouped(parts) {
  const groups = [];
  for (const item of parts) {
    const last = groups[groups.length - 1];
    if (item.kind === "tool" && Array.isArray(last)) last.push(item);
    else groups.push(item.kind === "tool" ? [item] : item);
  }
  return groups;
}

// file: (name) => Promise<Blob> of a file the user attached, for its preview.
export function bubble(message, answer, file) {
  if (message.role === "note") return h("div", { class: "note" }, t(message.text));
  if (message.role === "user") {
    return h("div", { class: "msg user" }, message.text, (message.files || []).map((name) => previewed(h("button", { type: "button", class: "sent" }, name), () => file(name))));
  }
  return h("div", { class: "msg" }, grouped(message.parts).map((item) => (Array.isArray(item) ? steps(item) : part(item, answer))));
}

// A question nobody answered before the turn ended can no longer be answered.
export function closeQuestions(messages) {
  for (const item of messages.flatMap((message) => message.parts || [])) {
    if (item.kind === "ask" && !item.state) item.state = "closed";
  }
}

export function add(message, event) {
  const last = message.parts[message.parts.length - 1];
  if (event.kind === "text" && last?.kind === "text") last.text += event.text;
  else if (event.kind === "ask") message.parts.push({ kind: "ask", text: event.text, id: event.id });
  else if (event.kind === "gate") message.parts.push({ kind: "gate", text: event.text.split("\n").slice(1, -1).join("\n"), open: event.id === "open" });
  else if (event.kind === "by") message.parts.push({ kind: "by", text: event.text, logo: event.id });
  else if (["text", "tool", "error", "limit"].includes(event.kind)) message.parts.push({ kind: event.kind, text: event.text });
}
