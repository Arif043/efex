// The chats the server keeps for this account: the list under "Chats", and a chat taken up again. Only where
// the server keeps chats (chat/info says so); elsewhere a chat lives in its tab.
import { moved } from "./attach.js";
import { language, t } from "./texts.js";
import { sure } from "../ui/ask.js";
import { resumed, settled, taken } from "./turn.js";

const when = new Intl.DateTimeFormat(language, { dateStyle: "short", timeStyle: "short" });

// A kept chat as the page shows one: every answer is built again from the events it was made of.
async function restored(chat, id) {
  const kept = await chat.api.turns(id);
  const usable = chat.agents.some((agent) => agent.name === kept.agent && agent.available);
  const state = { id, agent: usable ? kept.agent : chat.state.agent, messages: [] };
  for (const turn of kept.turns) {
    if (turn.role === "user") state.messages.push({ role: "user", text: turn.text, files: turn.files || [] });
    else {
      const reply = { role: "agent", parts: [] };
      state.messages.push(reply);
      for (const event of turn.events) taken(chat, state, reply, event);
    }
  }
  settled(state);
  if (kept.running) resumed(chat, state);  // its answer is still coming: this page reads along
  return state;
}

// The chat this tab shows, as the server keeps it now: after loading the page anew its answer may have gone on.
// A chat the server does not keep stays as the tab has it.
export async function refreshed(chat) {
  const kept = chat.state.messages.length ? await restored(chat, chat.state.id).catch(() => null) : null;
  if (kept) chat.state = kept;
}

// Shows another chat: one whose answer is still coming as it stands, any other as the server keeps it.
export async function opened(chat, id) {
  if (id === chat.state.id) return;
  try {
    chat.state = chat.live.get(id) || await restored(chat, id);
  } catch (problem) {
    chat.notice = problem.message;
    return;
  }
  chat.save();
  chat.requestUpdate();
  moved(chat);
}

async function dropped(chat, id) {
  const agreed = await sure(chat, t("Delete this chat?"), { detail: t("What was said in it is gone."), yes: t("Delete"), no: t("Cancel"), bad: true });
  if (!agreed) return;
  await chat.api.remove(id).catch((problem) => { chat.notice = problem.message; });
  chat.live.delete(id);
  if (id === chat.state.id) chat.reset();
}

// The list of chats, under the button that asked for it.
export async function history(chat, button) {
  const { chats } = await chat.api.chats().catch(() => ({ chats: [] }));
  const items = chats.map((kept) => ({ label: kept.title, checked: kept.id === chat.state.id, act: () => opened(chat, kept.id),
    detail: kept.running || chat.live.has(kept.id) ? t("working") : when.format(new Date(kept.changed)), drop: () => dropped(chat, kept.id) }));
  chat.openMenu(button, items.length ? items : [{ label: t("No chats yet."), act() {}, disabled: true }]);
}
