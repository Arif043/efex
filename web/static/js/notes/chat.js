// The chat beside the notes. It is the agent of the workspace, which keeps the knowledge base, in a
// conversation of its own. The chat itself comes from the kit (agentkit/web, served below kit/); here stands
// only what is the knowledge base's own: its look as design tokens, its words, and the note
// that is open, which goes along with a message unless the user unticks it.
import "../../kit/chat.js";
import { html } from "../../kit/vendor/lit.js";
import { icon } from "./icons.js";
import { t } from "./texts.js";

// The chat takes its look from the variables of this app, so it follows light and dark with it.
const TOKENS = { panel: "var(--side)", sunk: "var(--field)", ink: "var(--ink)", muted: "var(--muted)", line: "var(--sep)",
  accent: "var(--link)", accentSoft: "var(--accent-soft)", fill: "var(--ui-accent)", fillInk: "var(--on-accent)",
  bad: "var(--bad)", material: "var(--group)", radius: "12px" };
const STARTERS = ["What do we know about ", "Note that ", "Which notes stand alone?", "Tidy up: what is missing, what is there twice?"];
const KEY = "aios.notes.chat";

// Whether the chat stood open when this browser last showed the app.
export const wasOpen = () => localStorage.getItem(KEY) === "open";
export const keep = (open) => localStorage.setItem(KEY, open ? "open" : "closed");

function openNote(shell) {
  const note = shell.note && shell.note.id === shell.id ? shell.note : null;
  return note ? { label: `${t("About")}: ${note.title}`, prefix: `[Open note in the frontend: ${note.id} ${note.title}]\n` } : null;
}

export const chatButton = (shell) => html`<ui-button icon class="talk" label=${t("Chat with the agent")} .pressed=${shell.chatting}
  @click=${() => shell.talk(!shell.chatting)}>${icon("chat")}</ui-button>`;

// One element for as long as the chat is open, whatever note is shown: an answer that is on its way goes on.
export const chatPart = (shell) => html`<aside class="chat" aria-label=${t("Chat with the agent")}><agent-chat closable .base=${shell.host.base} .storage=${`${shell.host.base}notes-`}
  .tokens=${TOKENS} .context=${() => openNote(shell)} .starters=${STARTERS.map(t)} .placeholder=${t("Message to the agent, e.g. something to note")}
  .welcome=${{ title: t("What should the knowledge base know?"), text: t("Ask what is known, or say what to write down. The agent keeps the rules of the Zettelkasten.") }}
  @done=${() => shell.load().catch(() => {})} @close=${() => shell.talk(false)}></agent-chat></aside>`;
