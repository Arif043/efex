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
/* While files are added: a card that stays at the top of the side as the list scrolls under it. */
.side .uploading { position: sticky; top: 0; z-index: 2; display: grid; gap: 8px; padding: 10px 12px; border-radius: var(--ui-box);
  background: var(--field); box-shadow: 0 2px 12px rgb(0 0 0 / 0.18); }
.side .uploading > div { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.side .uploading span { flex: 1; min-width: 0; font-size: 0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.side .uploading small { color: var(--muted); font-variant-numeric: tabular-nums; }
.side .uploading ui-button { justify-self: start; }
/* An open file fills the middle: a line with its name and what can be done with it, then the file itself. */
.main.doc { display: flex; flex-direction: column; }
.filebar { display: flex; align-items: center; gap: 10px; padding: 10px 16px; box-shadow: inset 0 -1px 0 var(--sep); }
.filebar h1 { flex: 1; min-width: 0; font: 600 1.05rem/1.3 var(--sans); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.filebar .back { display: none; }
.filebar .tools { gap: 6px; }
.doc .view { flex: 1; min-height: 0; width: 100%; border: 0; display: grid; }
.doc iframe.view { background: var(--graph); }
.doc .view.picture { place-items: center; padding: 20px; overflow: auto; background: var(--graph); }
.doc .view.picture img { max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 8px; box-shadow: 0 2px 18px rgb(0 0 0 / 0.18); }
.doc .view.text { overflow-y: auto; align-content: start; gap: 8px; padding: 18px max(24px, calc((100% - 820px) / 2)) 48px; }
.doc .view.text pre { margin: 0; padding: 16px; border-radius: 10px; background: var(--field); white-space: pre-wrap; overflow-wrap: anywhere; font: 0.9rem/1.55 ui-monospace, "SF Mono", Menlo, monospace; user-select: text; -webkit-user-select: text; }
@container (max-width: 1160px) { .main.doc { height: 100cqh; } }
@container (max-width: 700px) { .filebar .back { display: inline-flex; } .filebar ui-select { display: none; } }
.side ui-group.target { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: var(--ui-box); }
/* Where a dragged note would land. */
ui-fold.target, .scroll.target ui-group { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: var(--ui-box); }
`;
