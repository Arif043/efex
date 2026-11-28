// One turn of the chat: the message goes out, the agent's events come in and are added to the answer.
import { header, model } from "./head.js";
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
  chat.frame.firstElementChild.replaceWith(header(chat));
  return { kind: "by", text: agent.label, id: agent.logo };
}

async function receive(chat, reply, body) {
  chat.paint();
  try {
    for await (const event of chat.api.stream(body)) {
      if (event.kind === "fresh") forgotten(chat);
      if (event.kind === "tool" && chat.options.tool) event.text = chat.options.tool(event.text);
      add(reply, event.kind === "agent" ? answeredBy(chat, event.text) : event);
      chat.paint();
    }
  } catch (problem) {
    add(reply, { kind: "error", text: problem.message });
  }
}

export async function send(chat) {
  const text = chat.input.value.trim() || (chat.attached.items.length ? t("Please look at the attached files.") : "");
  if (!text || chat.busy || !chat.state.agent || chat.attached.pending()) return;
  const reply = { role: "agent", parts: [] };
  const files = chat.attached.take();
  chat.state.messages.push({ role: "user", text, files }, reply);
  chat.input.value = "";
  chat.showContext();
  chat.busy = true;
  const agent = chat.agents.find((item) => item.name === chat.state.agent);
  await receive(chat, reply, { agent: agent.name, model: model(chat, agent)?.id || "", chat: chat.state.id, message: chat.prompt(text), files });
  closeQuestions(chat.state.messages);
  chat.busy = false;
  chat.save();
  chat.paint();
  chat.options.onDone?.();
}

// The user's yes or no to a question of the agent.
export async function answer(chat, item, allow) {
  item.state = allow ? "yes" : "no";
  chat.paint();
  const { answered } = await chat.api.answer(chat.state.id, item.id, allow).catch(() => ({ answered: false }));
  if (!answered) item.state = "closed";
  chat.paint();
}
