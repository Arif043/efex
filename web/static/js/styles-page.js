// What the pages of the workspace share. Each page is an element with a shadow root of its own; the colours
// and the accent come down to it as variables of the workspace (styles.js).
import { css } from "../kit/vendor/lit.js";

// A page: a column on the measure of the settings of a phone, with the type of the workspace. A page of the
// workspace itself is as wide as --page-width says (styles.js), where its sizes are set too.
export const pageStyles = css`
/* Nothing shows a bar to scroll by: what scrolls is moved by the wheel, the finger or the keys. */
:host, * { scrollbar-width: none; }
:host::-webkit-scrollbar, ::-webkit-scrollbar { display: none; }
:host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; align-content: start; width: 100%; max-width: var(--page-width, 680px); margin-inline: auto; }
*, *::before { box-sizing: border-box; }
[hidden] { display: none !important; }
::selection { background: var(--accent-soft); }
:focus-visible { outline: 3px solid var(--accent-soft); outline-offset: 2px; border-radius: 8px; }
h1 { margin: 0; font-size: 2.1rem; font-weight: 700; letter-spacing: -0.02em; line-height: 1.15; text-wrap: balance; }
p { margin: 0; }
small { font-size: 0.82rem; color: var(--muted); }
code { font: 0.82rem/1.5 ui-monospace, "SF Mono", Menlo, monospace; overflow-wrap: anywhere; }
/* A drag marks nothing and lifts no picture. What is worth copying stays text. */
:is(code, .said, .ran) { user-select: text; -webkit-user-select: text; }
img, svg { pointer-events: none; -webkit-user-drag: none; }
a { -webkit-user-drag: none; }
svg.icon { width: 1.4em; height: 1.4em; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex-shrink: 0; }
ui-input.long { width: 240px; max-width: 100%; }
ui-row span[slot="lead"], ui-fold span[slot="lead"] { display: flex; color: var(--accent); }
.foot { padding: 0 16px; color: var(--muted); font-size: 0.82rem; }
.foot a { color: var(--accent); cursor: pointer; }
`;

// The rounded square of an app, on its tile, in the dock and small in a row.
export const iconStyles = css`
.app-icon { display: grid; place-items: center; width: 62px; aspect-ratio: 1; border-radius: 22.5%; color: #fff; font-size: 1.75rem; font-weight: 600; box-shadow: 0 6px 14px rgb(0 0 0 / 0.14), inset 0 0.5px 0 rgb(255 255 255 / 0.35); }
.app-icon svg.icon { width: 52%; height: 52%; stroke-width: 1.7; }
.app-icon.pic { background: none; overflow: hidden; }
.app-icon img { width: 100%; height: 100%; display: block; }
.app-icon.small { width: 30px; font-size: 0.95rem; box-shadow: none; border-radius: 7px; }
@media (min-width: 720px) { .app-icon:not(.small) { width: 72px; } }
@media (prefers-reduced-motion: no-preference) { .app-icon { transition: transform 140ms cubic-bezier(0.2, 0.9, 0.3, 1), filter 140ms; } }
`;
