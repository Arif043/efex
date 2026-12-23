// What the two pages of the automations share: the head with what can be done, the card that says how things stand,
// and a name with a tag beside it.
import { css } from "../kit/vendor/lit.js";

export const automationStyles = css`
:host { max-width: 760px; gap: 16px; --ui-box: 18px; }
ui-group, efex-runs { --ui-size: 15px; --ui-small: 12.5px; --ui-pad: 18px; --ui-row: 54px; --ui-height: 32px; }
ui-card { --ui-size: 15px; --ui-small: 12.5px; --ui-pad: 18px; --ui-gap: 14px; }
ui-card.state { --ui-pad: 22px; }
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 16px; }
.head h1 { flex: 1 1 240px; min-width: 0; overflow-wrap: anywhere; }
.head ui-button { --ui-height: 36px; --ui-pad: 16px; --ui-radius: 10px; }
.acts { display: flex; flex-wrap: wrap; gap: 10px; }
.state { --word: var(--ui-ok); display: flex; flex-wrap: wrap; align-items: center; gap: 16px 20px; }
.state:is(.held, .stopped, .none, .paused) { --word: var(--ui-warn); }
.state.failed { --word: var(--ui-bad); }
.state.none, .state.paused { --word: var(--muted); }
.says { flex: 1 1 200px; min-width: 0; display: grid; gap: 4px; }
.says h2 { margin: 0; font-size: 1.35rem; font-weight: 700; letter-spacing: -0.02em; text-wrap: balance; }
.says p { color: var(--muted); text-wrap: pretty; overflow-wrap: anywhere; }
.says .word { color: var(--word); font-size: 0.85rem; font-weight: 650; display: inline-flex; align-items: center; gap: 5px; }
.word svg.icon { width: 1.1em; height: 1.1em; stroke-width: 2.8; }
.name { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-width: 0; }
.name > span { overflow-wrap: anywhere; }
ui-tag { display: inline-flex; align-items: center; gap: 4px; }
.ends { display: flex; justify-content: center; padding: 10px var(--ui-pad); box-shadow: inset 0 0.5px 0 var(--line); }
small.last { white-space: nowrap; }
@media (max-width: 520px) { ui-card { --ui-pad: 16px; } .head ui-button { flex: 1 1 auto; } ui-row small.last { display: none; } }
`;

// How a run that did not just do its task is marked: the kind of its tag.
export const TAGS = { running: "accent", held: "warn", stopped: "warn", failed: "bad", skipped: "" };
