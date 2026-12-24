// The chat with the agent of the workspace, which keeps the context, in a conversation of its own: beside the
// notes, or as the tab "Agent" (address "a"), where it fills the middle. Both are the same conversation. The chat itself comes from the kit (agentkit/web, served below kit/); here stands
// only what is the context's own: its look as design tokens, its words, and the note
// that is open, which goes along with a message unless the user unticks it.
import "../../kit/chat.js";
import { html, nothing } from "../../kit/vendor/lit.js";
import { icon } from "./icons.js";
import { t } from "./texts.js";

// The chat takes its look from the variables of this app, so it follows light and dark with it.
const TOKENS = { panel: "var(--side)", sunk: "var(--field)", ink: "var(--ink)", muted: "var(--muted)", line: "var(--sep)",
  accent: "var(--link)", accentSoft: "var(--accent-soft)", fill: "var(--ui-accent)", fillInk: "var(--on-accent)",
  bad: "var(--bad)", material: "var(--group)", radius: "12px" };
const STARTERS = ["Note that ", "What do we know about ", "What connects to ", "Check for conflicting statements about ",
  "What do we still need to decide about ", "Suggest how to tidy up the notes without changing them."];
const KEY = "efex.notes.chat";

// Whether the chat stood open when this browser last showed the app.
export const wasOpen = () => localStorage.getItem(KEY) === "open";
export const keep = (open) => localStorage.setItem(KEY, open ? "open" : "closed");

function openNote(shell) {
  const note = shell.note && shell.note.id === shell.id ? shell.note : null;
  return note ? { label: `${t("About")}: ${note.title}`, prefix: `[Open note in the frontend: ${note.id} ${note.title}]\n` } : null;
}

export const inAgent = (shell) => shell.path === "a";

const chat = (shell, wide) => html`<agent-chat ?closable=${!wide} ?wide=${wide} .base=${shell.host.base} .server=${shell.host.server} .storage=${`${shell.host.base}notes-`}
  .tokens=${TOKENS} .context=${() => openNote(shell)} .starters=${STARTERS.map(t)} .placeholder=${t("Message to the agent, e.g. something to note")}
  .welcome=${{ title: t("What should the context know?"), text: t("Ask what is known, or say what to write down. The agent keeps the rules of the Zettelkasten.") }}
  @done=${() => shell.load().catch(() => {})} @close=${() => shell.talk(false)}></agent-chat>`;

// One element for as long as the chat is open, whatever note is shown: an answer that is on its way goes on.
export const chatPart = (shell) => html`<aside class="chat" aria-label=${t("Chat with the agent")}>${chat(shell, false)}</aside>`;

// The tab "Agent": the chat in the middle. Beside it nothing else talks, so the button for the chat is not shown.
export const agentMain = (shell) => html`<section class="main wide agent">
  <header class="bar"><ui-button icon class="back" label=${t("Back")} @click=${() => shell.host.back("")}>${icon("back")}</ui-button></header>
  ${chat(shell, true)}</section>`;

export const agentSide = () => html`<p class="about">${t("The agent of the workspace keeps the context: ask what is known, say what to note, or hand it a file to keep.")}</p>`;

export const chatButton = (shell) => (inAgent(shell) ? nothing : html`<ui-button icon class="talk" label=${t("Chat with the agent")} .pressed=${shell.chatting}
  @click=${() => shell.talk(!shell.chatting)}>${icon("chat")}</ui-button>`);
