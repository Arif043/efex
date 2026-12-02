// One turn of the chat: the message goes out, the agent's events come in and are added to the answer.
import { pending, take } from "./attach.js";
import { model } from "./head.js";
import { add, closeQuestions } from "./parts.js";
import { t } from "./texts.js";

const FORGOTTEN = "New conversation: the agent no longer knows the messages above.";

// The server started a conversation without memory although this chat already shows messages.
function forgotten(chat) {
  const earlier = chat.state.messages.length - 2;
  if (earlier > 0) chat.state.messages.splice(earlier, 0, { role: "note", text: FORGOTTEN });
}

// The server says at the start of every answer who gives it: shown above the answer, with the model
// if one was chosen, and in automatic mode also in the head.
function answeredBy(chat, name) {
  const agent = chat.agents.find((item) => item.name === name) || { label: name, logo: "", models: [] };
  const chosen = chat.state.agent === name ? model(chat, agent) : null;
  chat.state.by = name;
  return { kind: "by", text: chosen?.id ? `${agent.label} · ${chosen.label}` : agent.label, id: agent.logo };
}

async function receive(chat, reply, body) {
  try {
    for await (const event of chat.api.stream(body)) {
      if (event.kind === "fresh") forgotten(chat);
      if (event.kind === "tool" && chat.tool) event.text = chat.tool(event.text);
      add(reply, event.kind === "agent" ? answeredBy(chat, event.text) : event);
      chat.requestUpdate();
    }
  } catch (problem) {
    add(reply, { kind: "error", text: problem.message });
  }
}

export async function send(chat) {
  const text = chat.field.value.trim() || (chat.files.length ? t("Please look at the attached files.") : "");
  if (!text || chat.busy || !chat.state.agent || pending(chat)) return;
  const reply = { role: "agent", parts: [] };
  const files = take(chat);
  chat.state.messages.push({ role: "user", text, files }, reply);
  chat.field.value = "";
  chat.notice = "";
  chat.busy = true;
  const agent = chat.agents.find((item) => item.name === chat.state.agent);
  await receive(chat, reply, { agent: agent.name, model: model(chat, agent)?.id || "", chat: chat.state.id, message: chat.prompt(text), files });
  closeQuestions(chat.state.messages);
  for (const item of reply.parts) if (item.kind === "handed") item.done = true;  // the answer ended: nobody works for it any more
  chat.busy = false;
  chat.save();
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
