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
/* Where a dragged note would land. */
ui-fold.target, .scroll.target ui-group { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: var(--ui-box); }
`;
