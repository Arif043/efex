// The chat beside the notes, and what the side shows while a note is dragged onto a folder.
import { css } from "../../kit/vendor/lit.js";

export const side = css`
/* The chat with the agent: a column of its own where there is room, in place of what stands beside the note
   where there is less, and over the page where the app is narrow. */
.tools { display: flex; align-items: center; gap: 10px; }
.side .talk { display: none; }
.chat { display: flex; flex-direction: column; min-width: 0; min-height: 0; grid-column: 3; grid-row: 1; background: var(--side); box-shadow: inset 1px 0 0 var(--sep); }
.chatting .beside { display: none; }
.chatting .main.wide { grid-column: 2; }
@container (min-width: 1640px) {
  .wissen.chatting { grid-template-columns: 300px minmax(0, 1fr) 360px 400px; }
  .chatting .beside { display: grid; }
  .chatting .main.wide { grid-column: 2 / 4; }
  .chat { grid-column: 4; }
}
@container (max-width: 1160px) {
  .chatting .beside { display: grid; }
  .chat { position: absolute; inset: 0 0 0 auto; width: min(100%, 400px); z-index: 4; box-shadow: -12px 0 40px rgb(0 0 0 / 0.22), inset 1px 0 0 var(--sep); }
}
@container (max-width: 700px) { .side .talk { display: inline-flex; } .chat { width: 100%; } }
.side > header span { display: flex; gap: 6px; }
/* The tab "Agent": the chat fills the middle, a line at the side says what it is for. */
.main.agent agent-chat { flex: 1; min-height: 0; }
.main.agent .bar { display: none; }
@container (max-width: 700px) { .main.agent .bar { display: flex; padding-bottom: 0; } }
.side .about { padding: 4px 8px; color: var(--muted); font-size: 0.9rem; line-height: 1.45; }
/* Notes or files, and the files of one folder with the one that is open. */
.side .halves { display: flex; margin-bottom: 12px; }
.side ui-drop.scroll { display: grid; gap: 12px; align-content: start; }
.doc { display: grid; gap: 14px; align-content: start; }
.doc h1 { font: 700 2rem/1.15 var(--serif); letter-spacing: -0.015em; overflow-wrap: anywhere; }
.doc .where { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.doc img { max-width: 100%; max-height: 75cqh; border-radius: 10px; justify-self: center; }
.doc iframe { width: 100%; height: 75cqh; border: 0; border-radius: 10px; background: #fff; }
.doc pre { margin: 0; padding: 14px; border-radius: 10px; background: var(--field); white-space: pre-wrap; overflow-wrap: anywhere; font: 0.9rem/1.5 ui-monospace, "SF Mono", Menlo, monospace; user-select: text; -webkit-user-select: text; }
/* Where a dragged note would land. */
ui-fold.target, .scroll.target ui-group { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: var(--ui-box); }
`;
