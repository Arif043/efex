// How the parts of a chat message are drawn: text, folded steps, questions, errors.
import { html, nothing } from "./vendor/lit.js";
import { form, questions } from "./asked.js";
import { markdown } from "./markdown.js";
import { looks } from "./preview.js";
import { t } from "./texts.js";
import { marked } from "../ui/links.js";

const ASKED = { yes: "allowed", no: "denied", closed: "not answered" };

function question(item, chat) {
  if (item.questions) return form(item, chat);
  const buttons = html`<button class="primary" @click=${() => chat.answer(item, true)}>${t("Allow")}</button>
    <button @click=${() => chat.answer(item, false)}>${t("Deny")}</button>`;
  return html`<div class="ask"><div>${t("The agent asks to run this:")}</div><div class="tool" title=${item.text}>${item.text}</div>
    <div class="row">${item.state ? html`<small>${t(ASKED[item.state])}</small>` : buttons}</div></div>`;
}

// What the check after an answer found. The agent gets one round to fix it; what stays is shown as open.
function gate(item) {
  const title = item.open ? "Still open after the correction" : "The check found errors. The agent corrects them.";
  return html`<div class="gate ${item.open ? "open" : ""}"><b>${t(title)}</b><pre>${item.text}</pre></div>`;
}

// What an agent does that works for this one, e.g. the agent of an app the task was handed to: shown as it
// happens, and folded once that agent is done. chat.named, if the page gives one, says what its app is called.
function handed(item, chat) {
  const waits = item.parts.some((inner) => inner.kind === "ask" && !item.done);
  const state = item.done ? "done" : waits ? "waits for your answer in the inbox" : "working";
  return html`<details class="handed ${item.done ? "" : "live"}" ?open=${!item.done}><summary><i aria-hidden="true"></i><b>${chat.named?.(item.app) || item.app}</b> · ${t(state)}</summary>
    ${grouped(item.parts).map((inner) => (Array.isArray(inner) ? steps(inner) : inner.kind === "ask" ? nothing : part(inner, chat)))}</details>`;
}

function part(item, chat) {
  if (item.kind === "handed") return handed(item, chat);
  if (item.kind === "gate") return gate(item);
  if (item.kind === "by") return html`<div class="by"><span class="logo ${item.logo}" aria-hidden="true"></span>${item.text}</div>`;
  if (item.kind === "limit") return html`<div class="note">${item.text}: ${t("limit reached. Another agent takes over.")}</div>`;
  if (item.kind === "ask") return question(item, chat);
  if (item.kind === "tool") return html`<div class="tool" title=${item.text}>${item.text}</div>`;
  if (item.kind === "error") return html`<div class="msg error">${item.text}</div>`;
  return markdown(item.text);
}

// The commands an agent ran are detail: folded into one line, open on request.
function steps(tools) {
  const last = tools[tools.length - 1].text;
  return html`<details class="steps"><summary>${tools.length} ${t(tools.length === 1 ? "step" : "steps")} · ${last}</summary>
    ${tools.map((item) => html`<div class="tool" title=${item.text}>${item.text}</div>`)}</details>`;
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

// A file the user sent: its name, and a look at it while the pointer or the focus rests there.
function sent(name, chat) {
  const { show, hide } = looks(chat, () => chat.api.file(chat.state.id, name));
  return html`<button type="button" class="sent" @pointerenter=${show} @focus=${show} @pointerleave=${hide} @blur=${hide}>${name}</button>`;
}

export function bubble(message, chat) {
  if (message.role === "note") return html`<div class="note">${t(message.text)}</div>`;
  if (message.role === "user") return html`<div class="msg user">${marked(message.text)}${(message.files || []).map((name) => sent(name, chat))}</div>`;
  return html`<div class="msg">${grouped(message.parts).map((item) => (Array.isArray(item) ? steps(item) : part(item, chat)))}</div>`;
}

// A question nobody answered before the turn ended can no longer be answered.
export function closeQuestions(messages) {
  for (const item of messages.flatMap((message) => message.parts || [])) {
    if (item.kind === "ask" && !item.state) item.state = "closed";
  }
}

// An event of an agent that works for this one goes into that agent's block: the one of its app that is still at work.
function addHanded(message, event) {
  let block = message.parts.findLast((item) => item.kind === "handed" && item.app === event.detail && !item.done);
  if (!block && event.id !== "done") message.parts.push(block = { kind: "handed", app: event.detail, parts: [], done: false });
  if (event.id === "done" && block) block.done = true;
  else if (block) add(block, { kind: event.id, text: event.text, id: "" });
}

export function add(message, event) {
  if (event.kind === "handed") return addHanded(message, event);
  const last = message.parts[message.parts.length - 1];
  if (event.kind === "text" && last?.kind === "text") last.text += event.text;
  else if (event.kind === "ask") message.parts.push({ kind: "ask", text: event.text, id: event.id, questions: questions(event.detail) });
  else if (event.kind === "gate") message.parts.push({ kind: "gate", text: event.text.split("\n").slice(1, -1).join("\n"), open: event.id === "open" });
  else if (event.kind === "by") message.parts.push({ kind: "by", text: event.text, logo: event.id });
  else if (["text", "tool", "error", "limit"].includes(event.kind)) message.parts.push({ kind: event.kind, text: event.text });
}
