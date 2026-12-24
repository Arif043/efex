// The chats the server keeps for this account: the last ones before the first message of a new chat, all of them
// with the design system's field to search in under "Chats", and a chat taken up again. Only where the server keeps chats (chat/info
// says so); elsewhere a chat lives in its tab.
import { html, nothing } from "./vendor/lit.js";
import { moved } from "./attach.js";
import { icon } from "./icons.js";
import { days, stand, when } from "./listed.js";
import { locale, t } from "./texts.js";
import { sure } from "../ui/ask.js";
import "../ui/icons.js";
import "../ui/input.js";
import { resumed, settled, taken } from "./turn.js";

const RECENT = 4;  // chats a new chat offers to go on with
const SETTLE_MS = 200;  // typing in the search field asks once it rests
const STANDS = { working: "working", waiting: "waits for you", failed: "failed" };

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
  const { view } = chat;
  if (id === chat.state.id) chat.reset();  // the chat that is shown: a new one takes its place
  browse(chat, Boolean(view));
}

// Reads the list anew: with the page, after every answer, and when the server says a chat has a name now. The
// answer to an older search does not come over a newer one.
export async function listed(chat) {
  if (!chat.kept) return;
  const find = chat.find;
  const { chats } = await chat.api.chats(find).catch(() => ({ chats: null }));
  if (chats && find === chat.find) chat.chats = chats;
}

// Shows all chats, or the chat again. The search ends with the list: before a new chat the last ones stand, unfiltered.
export function browse(chat, on = chat.view !== "chats") {
  clearTimeout(chat.finding);
  Object.assign(chat, { view: on ? "chats" : "", find: "" });
  return listed(chat);
}

function sought(chat, words) {
  chat.find = words.trim();
  clearTimeout(chat.finding);
  chat.finding = setTimeout(() => listed(chat), SETTLE_MS);
}

async function picked(chat, id) {
  await opened(chat, id);
  browse(chat, false);
}

// The mark before a chat: the picture of the first app that worked in it, its first letter where the page has no
// picture of it, a speech bubble where the agent did it alone. chat.pictured and chat.named are the page's.
function tile(chat, kept) {
  const app = (kept.apps || [])[0];
  const picture = app && chat.pictured?.(app);
  if (picture) return html`<span class="tile" aria-hidden="true"><img src=${picture} alt="" draggable="false"></span>`;
  return html`<span class="tile" aria-hidden="true">${app ? (chat.named?.(app) || app).slice(0, 1).toUpperCase() : icon("chat")}</span>`;
}

// One chat: its name, and under it how it stands if there is something to say, the apps that worked in it and when
// it was last used. more: a menu at its end takes it away, out of reach of a press that only wants to open it.
function row(chat, kept, { named = true, more = false } = {}) {
  const state = stand(kept, chat.live.has(kept.id));
  const apps = (kept.apps || []).map((app) => chat.named?.(app) || app).join(", ");
  const shown = kept.id === chat.state.id;
  const menu = (event) => chat.openMenu(event.currentTarget, [{ label: t("Delete"), bad: true, act: () => dropped(chat, kept.id) }]);
  return html`<li class="kept ${shown ? "shown" : ""}">
    <button type="button" class="open" aria-current=${shown ? "true" : nothing} @click=${() => picked(chat, kept.id)}>${tile(chat, kept)}
      <span class="words"><b>${kept.title}</b>
        <small>${state ? html`<span class="stand ${state}">${t(STANDS[state])}</span> · ` : nothing}${apps ? `${apps} · ` : nothing}${when(kept.changed, locale, new Date(), named)}</small></span></button>
    ${more ? html`<button type="button" class="quiet round more" aria-haspopup="menu" aria-label=${`${t("More")}: ${kept.title}`} @click=${menu}>${icon("more")}</button>` : nothing}</li>`;
}

// Before the first message of a new chat: the chats used last, to go on with, and the way to all of them.
export function recent(chat) {
  const chats = chat.chats || [];
  if (!chat.kept || !chats.length) return nothing;
  return html`<section class="recent"><h2>${t("Continue")}</h2>
    <ul>${chats.slice(0, RECENT).map((kept) => row(chat, kept))}</ul>
    ${chats.length > RECENT ? html`<button type="button" class="quiet" @click=${() => browse(chat, true)}>${t("All chats")}</button>` : nothing}</section>`;
}

// All chats of the account in place of the conversation: a field that searches their names and what was said, and
// the chats under the day they were last used. Escape goes back to the chat.
export function overview(chat) {
  const chats = chat.chats;
  const none = () => html`<p class="empty">${chat.find ? t("Nothing found.") : t("No chats yet.")}</p>`;
  const group = ({ name, chats: held }) => html`<section><h2>${t(name)}</h2>
    <ul>${held.map((kept) => row(chat, kept, { named: !["Today", "Yesterday"].includes(name), more: true }))}</ul></section>`;
  return html`<div class="chats" @keydown=${(event) => { if (event.key === "Escape" && !chat.menu) browse(chat, false); }}>
    <ui-input class="find" type="search" label=${t("Search chats")} placeholder=${t("Search chats")} .value=${chat.find}
      @input=${(event) => sought(chat, event.currentTarget.value)}><ui-icon slot="lead" name="search"></ui-icon></ui-input>
    ${!chats ? nothing : chats.length ? days(chats).map(group) : none()}</div>`;
}
