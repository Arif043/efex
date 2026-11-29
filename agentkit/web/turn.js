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

// In automatic mode the server says who answers: shown in the head and above the answer.
function answeredBy(chat, name) {
  const agent = chat.agents.find((item) => item.name === name) || { label: name, logo: "" };
  chat.state.by = name;
  return { kind: "by", text: agent.label, id: agent.logo };
}

// The server names the agent only when a conversation begins. In automatic mode every answer says
// who gave it, so a later answer takes the name from the one before.
function named(chat, reply) {
  if (chat.state.agent === "auto" && chat.state.by) add(reply, answeredBy(chat, chat.state.by));
}

async function receive(chat, reply, body) {
  try {
    for await (const event of chat.api.stream(body)) {
      if (event.kind === "fresh") forgotten(chat);
      if (event.kind === "tool" && chat.tool) event.text = chat.tool(event.text);
      if (event.kind !== "agent" && !reply.parts.length) named(chat, reply);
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
