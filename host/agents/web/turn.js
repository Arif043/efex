// One turn of the chat: the message goes out, the agent's events come in and are added to the answer. A turn
// belongs to the chat it began in (its state): it goes on while another chat is shown.
import { pending, take } from "./attach.js";
import { model } from "./head.js";
import { add, closeQuestions } from "./parts.js";
import { t } from "./texts.js";

const FORGOTTEN = "New conversation: the agent no longer knows the messages above.";

// The server started a conversation without memory although this chat already shows messages.
function forgotten(state) {
  const earlier = state.messages.length - 2;
  if (earlier > 0) state.messages.splice(earlier, 0, { role: "note", text: FORGOTTEN });
}

// The server says at the start of every answer who gives it: shown above the answer, with the model
// if one was chosen, and in automatic mode also in the head.
function answeredBy(chat, state, name) {
  const agent = chat.agents.find((item) => item.name === name) || { label: name, logo: "", models: [] };
  const chosen = state.agent === name ? model(chat, agent) : null;
  state.by = name;
  return { kind: "by", text: chosen?.id ? `${agent.label} · ${chosen.label}` : agent.label, id: agent.logo };
}

// What one event of the server adds to the answer: as it arrives, and again when a kept chat is opened.
export function taken(chat, state, reply, event) {
  if (event.kind === "fresh") forgotten(state);
  if (event.kind === "tool" && chat.tool) event.text = chat.tool(event.text);
  add(reply, event.kind === "agent" ? answeredBy(chat, state, event.text) : event);
}

// The answer ended: a question nobody answered is closed, and nobody works for it any more.
export function settled(state) {
  closeQuestions(state.messages);
  for (const item of state.messages.flatMap((message) => message.parts || [])) if (item.kind === "handed") item.done = true;
}

async function receive(chat, state, reply, body) {
  try {
    for await (const event of chat.api.stream(body)) {
      taken(chat, state, reply, event);
      chat.requestUpdate();
    }
  } catch (problem) {
    add(reply, { kind: "error", text: problem.message });
  }
}

export async function send(chat) {
  const { state } = chat;
  const text = chat.field.value.trim() || (chat.files.length ? t("Please look at the attached files.") : "");
  if (!text || state.busy || !state.agent || pending(chat)) return;
  const reply = { role: "agent", parts: [] };
  const files = take(chat);
  state.messages.push({ role: "user", text, files }, reply);
  chat.field.value = "";
  chat.notice = "";
  chat.working(state, true);
  const agent = chat.agents.find((item) => item.name === state.agent);
  await receive(chat, state, reply, { agent: agent.name, model: model(chat, agent)?.id || "", chat: state.id, message: chat.prompt(text), files });
  settled(state);
  chat.working(state, false);
  chat.dispatchEvent(new CustomEvent("done"));
}

// The user's yes or no to a question of the agent.
export async function answer(chat, item, allow) {
  item.state = allow ? "yes" : "no";
  chat.requestUpdate();
  const { answered } = await chat.api.answer(chat.state.id, item.id, allow).catch(() => ({ answered: false }));
  if (!answered) item.state = "closed";
  chat.requestUpdate();
}
