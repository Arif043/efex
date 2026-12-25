// The chat's own styles. They live in its shadow root and reach nothing outside. What it looks like is
// given by the page as design tokens; their names and defaults stand at the top of the sheet.
import { logoStyles } from "./logos.js";
import { css } from "./vendor/lit.js";

export const styles = css`
/* Nothing shows a bar to scroll by: what scrolls is moved by the wheel, the finger or the keys. */
:host, * { scrollbar-width: none; }
:host::-webkit-scrollbar, ::-webkit-scrollbar { display: none; }
:host { display: flex; flex-direction: column; flex: 1; min-height: 0; min-width: 0; }
/* The chat's own styles. They live in its shadow root and reach nothing outside.

   What it looks like is given by the page as design tokens: variables on the chat's element, set by
   new Chat(element, { tokens }) or in the page's own style sheet. Each has a default here.

   --chat-panel       surface of menus, previews and of text inside notes
   --chat-sunk        the message field, quiet buttons, tool lines
   --chat-ink         text                    --chat-muted   secondary text
   --chat-line        hairlines               --chat-accent  links, quiet buttons, the tick in a menu
   --chat-fill        the send button and the user's messages     --chat-fill-ink   text on them
   --chat-accent-soft focus ring              --chat-warn-soft, --chat-bad, --chat-bad-soft   notes and errors
   --chat-warn        a chat that waits for the person
   --chat-material    background of a menu    --chat-shadow  of what floats
   --chat-radius      corners of notes        --chat-round   corners of buttons and the field
   --chat-font        typeface; by default the page's

   The background is not the chat's: it shows the element it stands in. */
/* The short names live on .chat, not on the element itself: a page may hand over its own variable of
   the same name (--chat-sunk: var(--sunk)) without the two chasing each other. */
.chat {
  --panel: var(--chat-panel, #ffffff); --sunk: var(--chat-sunk, rgb(120 120 128 / 0.12)); --ink: var(--chat-ink, inherit);
  --muted: var(--chat-muted, rgb(110 110 115)); --line: var(--chat-line, rgb(60 60 67 / 0.18));
  --accent: var(--chat-accent, #005fcc); --fill: var(--chat-fill, #005fcc); --accent-ink: var(--chat-fill-ink, #ffffff);
  --accent-soft: var(--chat-accent-soft, rgb(0 95 204 / 0.2)); --warn-soft: var(--chat-warn-soft, rgb(255 149 0 / 0.16));
  --warn: var(--chat-warn, light-dark(#b25000, #ff9f0a)); --bad: var(--chat-bad, #c9001a); --bad-soft: var(--chat-bad-soft, rgb(255 59 48 / 0.14));
  --material: var(--chat-material, var(--panel)); --shadow: var(--chat-shadow, 0 12px 40px rgb(0 0 0 / 0.16));
  --radius: var(--chat-radius, 14px); --round: var(--chat-round, 999px);
}
* { box-sizing: border-box; }
.chat { height: 100%; min-height: 0; min-width: 0; flex: 1; display: flex; flex-direction: column; color: var(--ink); font: var(--chat-font, inherit); }
h1 { margin: 0; font-size: 2.1rem; font-weight: 700; letter-spacing: -0.02em; line-height: 1.2; text-wrap: balance; }
p { margin: 0 0 0.6em; }
small { font-size: 0.82rem; }
.muted { color: var(--muted); }
code, pre { font: 13px/1.5 ui-monospace, "SF Mono", Menlo, monospace; }
pre { background: var(--sunk); padding: 12px; border-radius: 10px; overflow: auto; white-space: pre-wrap; margin: 0; }
:focus-visible { outline: 3px solid var(--accent-soft); outline-offset: 1px; border-radius: 8px; }
svg.icon { width: 1.35em; height: 1.35em; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex-shrink: 0; }
button, textarea, input { font: inherit; color: inherit; }
button { background: var(--sunk); color: var(--accent); border: 0; border-radius: var(--round); min-height: 34px; padding: 6px 15px; font-weight: 500; cursor: pointer; white-space: nowrap; }
button.primary { background: var(--fill); color: var(--accent-ink); font-weight: 600; }
button.quiet { background: transparent; padding: 6px 8px; }
button.round { width: 34px; padding: 0; display: inline-grid; place-items: center; }
button:disabled { opacity: 0.4; cursor: default; }
input[type="checkbox"] { width: 20px; height: 20px; accent-color: var(--accent); }
label.check { display: flex; align-items: center; gap: 10px; }
.late { color: var(--bad); font-weight: 600; }
.empty { padding: 18px 0; color: var(--muted); }

.chat > header { display: flex; gap: 8px; align-items: center; padding: 12px; }
/* What is pressed is not marked by a stray drag: the head, buttons, icons. What was said stays text. */
.chat > header, .chat button, .chat summary, .chat svg, .chat .working { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.chat svg { pointer-events: none; }
.chat img { -webkit-user-drag: none; }
.chat > header .gap { flex: 1; }
.chat > header > * { flex-shrink: 0; }
/* On a phone, or in a narrow column beside an app, the way to a new chat has to stay in sight: the agent is then
   shown by its logo alone and the name of the model is cut. */
.chat > header { container-type: inline-size; }
.chat > header .picker.model { flex-shrink: 1; min-width: 0; }
.picker .name { overflow: hidden; text-overflow: ellipsis; }
@container (max-width: 480px) {
  .picker:not(.model) .logo + .name { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); }
}
.log { flex: 1; overflow: auto; padding: 8px 16px 16px; display: flex; flex-direction: column; gap: 10px; }
form { padding: 8px 12px 12px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; margin: 0; }
:host([wide]) .chat > header, :host([wide]) .log, :host([wide]) .chats, :host([wide]) form { width: 100%; max-width: 780px; margin-inline: auto; }
:host([wide]) .close { display: none; }
.compose { display: flex; align-items: flex-end; gap: 8px; background: var(--sunk); border-radius: calc(min(var(--round), 22px)); padding: 5px; }
.compose .ui-linked { flex: 1; min-width: 0; }
.compose .ui-links { padding: 7px 4px; }
.compose textarea { flex: 1; width: 100%; min-width: 0; border: 0; background: transparent; padding: 7px 4px; min-height: 34px; max-height: 40vh; resize: none; field-sizing: content; }
.compose textarea::placeholder { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--muted); }
.compose textarea:focus { outline: none; }
.compose button { flex-shrink: 0; }
.files { display: flex; flex-wrap: wrap; gap: 6px; }
.files:empty { display: none; }
.file { display: inline-flex; align-items: center; gap: 6px; max-width: 240px; background: var(--sunk); border-radius: 12px; padding: 4px 4px 4px 8px; font-size: 0.85rem; }
.file > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.file img { width: 28px; height: 28px; object-fit: cover; border-radius: 6px; }
.file svg { width: 1rem; height: 1rem; flex-shrink: 0; color: var(--muted); }
.file.loading { opacity: 0.55; }
.file button { min-height: 0; padding: 4px; }
.mic.recording { color: var(--bad); background: var(--bad-soft); }
.chip { font-size: 0.8rem; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 6px; }

.picker { display: inline-flex; align-items: center; gap: 8px; color: var(--ink); font-weight: 600; }
.picker.model { font-weight: 400; color: var(--muted); background: transparent; padding-inline: 8px; }
.picker svg { width: 1rem; height: 1rem; color: var(--muted); }
${logoStyles}
.picker .logo { margin-right: 0; }
.by { display: inline-flex; align-items: center; font-size: 0.8rem; color: var(--muted); }
.chat > header .by { flex-shrink: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.menu { position: fixed; z-index: 30; min-width: 230px; max-width: min(340px, calc(100vw - 16px)); background: var(--material); backdrop-filter: blur(30px); -webkit-backdrop-filter: blur(30px); border-radius: 14px; box-shadow: var(--shadow); overflow: hidden; color: var(--ink); }
.menu button { width: 100%; display: flex; gap: 8px; align-items: flex-start; text-align: left; white-space: normal; background: transparent; color: var(--ink); border-radius: 0; padding: 11px 16px; min-height: 44px; font-weight: 400; border-bottom: 0.5px solid var(--line); }
.menu .item { display: flex; border-bottom: 0.5px solid var(--line); }
.menu .item:last-child { border-bottom: 0; }
.menu .item > button { border-bottom: 0; min-width: 0; }
.menu .item > button > span:last-child { min-width: 0; overflow-wrap: anywhere; }
.menu .item > button.bad { color: var(--bad); }
.menu { max-height: min(70vh, 520px); overflow-y: auto; }
.menu .chosen { flex: 0 0 16px; color: var(--accent); font-weight: 700; }
.menu button small { display: block; }
.menu button:disabled { opacity: 0.45; }

.welcome { margin: auto 0; padding: 12px 0 28px; display: grid; gap: 10px; }
.starters { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.starters button { white-space: normal; text-align: left; border-radius: calc(min(var(--round), 16px)); padding: 9px 14px; }
/* The kept chats: the last ones under the welcome, all of them in place of the conversation. */
.chat.listing form { display: none; }
/* Nothing stands under the list, so its end leaves room for what a page lays over its foot, a dock. */
.chats { flex: 1; overflow: auto; padding: 8px 16px 96px; display: flex; flex-direction: column; gap: 20px; }
.recent { margin-top: 26px; display: grid; gap: 4px; }
.chats section { display: grid; gap: 4px; }
.recent h2, .chats h2 { margin: 0; font-size: 0.8rem; font-weight: 600; letter-spacing: 0; color: var(--muted); }
.recent ul, .chats ul { list-style: none; margin: 0 -10px; padding: 0; display: grid; }
.recent > button { justify-self: start; margin-left: -8px; }
.kept { display: flex; align-items: center; gap: 2px; border-radius: 12px; }
.kept .open { flex: 1; min-width: 0; min-height: 52px; display: flex; align-items: center; gap: 12px; padding: 7px 10px; text-align: left; background: transparent; color: var(--ink);
  font-weight: 400; border-radius: 12px; }
.kept.shown { background: var(--sunk); }
.kept .words { min-width: 0; display: grid; gap: 1px; }
.kept b, .kept small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kept b { font-weight: 500; }
.kept small { color: var(--muted); }
.kept .more { flex: none; margin-right: 6px; color: var(--muted); }
.tile { flex: none; width: 34px; height: 34px; display: grid; place-items: center; overflow: hidden; border-radius: 22.5%; background: var(--sunk); color: var(--muted); font-weight: 600; }
.tile img { display: block; width: 100%; height: 100%; }
.tile svg.icon { width: 18px; height: 18px; }
.stand { font-weight: 500; }
.stand::before { content: ""; display: inline-block; width: 7px; height: 7px; margin-right: 6px; border-radius: 50%; background: currentColor; vertical-align: 1px; }
.stand.working { color: var(--accent); }
.stand.waiting { color: var(--warn); }
.stand.failed { color: var(--bad); }
.find { display: flex; flex: none; }
.chat > header button[aria-pressed="true"] { background: var(--sunk); padding-inline: 12px; }
.msg { max-width: 100%; overflow-wrap: anywhere; }
.msg.user { align-self: flex-end; background: var(--fill); color: var(--accent-ink); padding: 8px 14px; border-radius: 20px 20px 6px 20px; white-space: pre-wrap; max-width: 82%; }
/* On the filled bubble a link keeps the bubble's words, on a lighter ground. */
.msg.user mark.ui-link { --ground: rgb(255 255 255 / 0.24); color: inherit; }
/* The chat's own accent for links elsewhere in it. */
:host { --ui-accent: var(--accent); }
.msg.error { color: var(--bad); }
.md > :last-child { margin-bottom: 0; }
.md > :first-child { margin-top: 0; }
.md ul, .md ol { margin: 0 0 0.6em; padding-left: 1.3em; }
.md li > ul, .md li > ol { margin-bottom: 0; }
.md h2, .md h3, .md h4 { margin: 0.9em 0 0.3em; font-size: 1rem; font-weight: 600; letter-spacing: 0; line-height: 1.3; }
.md h2 { font-size: 1.2rem; }
.md h3 { font-size: 1.08rem; }
.md a { color: var(--accent); text-decoration: underline; text-underline-offset: 2px; overflow-wrap: anywhere; }
.md blockquote { margin: 0 0 0.6em; padding-left: 12px; border-left: 3px solid var(--line); color: var(--muted); }
.md hr { border: 0; border-top: 0.5px solid var(--line); margin: 0.9em 0; }
.md .table { overflow-x: auto; margin: 0 0 0.6em; }
.md table { border-collapse: collapse; font-size: 0.92em; }
.md th, .md td { text-align: left; vertical-align: top; padding: 6px 12px 6px 0; border-bottom: 0.5px solid var(--line); }
.md th { font-weight: 600; white-space: nowrap; }
.md tr > :last-child { padding-right: 0; }
.md tbody tr:last-child td { border-bottom: 0; }
.md .right { text-align: right; }
.md .center { text-align: center; }
.md code { background: var(--sunk); padding: 1px 5px; border-radius: 5px; }
.md pre code { background: none; padding: 0; }
.tool { font: 12px/1.4 ui-monospace, "SF Mono", Menlo, monospace; color: var(--muted); background: var(--sunk); border-radius: 8px; padding: 5px 9px; margin: 4px 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.steps summary { cursor: pointer; font-size: 0.8rem; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 4px 0; }
.handed { margin: 6px 0; padding: 4px 12px; border-left: 2px solid var(--line); }
.handed.live { border-left-color: var(--accent); }
.handed > summary { cursor: pointer; font-size: 0.85rem; color: var(--muted); padding: 4px 0; display: flex; align-items: center; gap: 8px; }
.handed > summary b { color: inherit; font-weight: 600; }
.handed > summary i { width: 7px; height: 7px; border-radius: 50%; background: var(--muted); opacity: 0.5; flex: none; }
.handed.live > summary i { background: var(--accent); opacity: 1; }
.working { color: var(--muted); font-size: 0.87rem; }
.ask, .gate { background: var(--warn-soft); border-radius: var(--radius); padding: 12px; margin: 6px 0; display: grid; gap: 8px; }
.ask .tool { white-space: pre-wrap; overflow-wrap: anywhere; background: var(--panel); }
.ask .row { display: flex; gap: 8px; }
.ask fieldset { border: 0; margin: 0; padding: 0; min-width: 0; display: grid; gap: 6px; }
.ask legend { padding: 0 0 6px; font-weight: 600; }
.ask legend small { display: block; color: var(--muted); font-weight: 400; }
.ask .choice { display: grid; gap: 2px; text-align: left; white-space: normal; background: var(--panel); color: var(--ink); font-weight: 400; border-radius: 10px; padding: 8px 12px; border: 1.5px solid transparent; }
.ask .choice small { color: var(--muted); }
.ask .choice[aria-checked="true"] { border-color: var(--accent); }
.ask input[type="text"] { width: 100%; min-height: 34px; border: 0; border-radius: 10px; background: var(--panel); padding: 6px 12px; }
.ask .said { display: grid; gap: 2px; }
.ask .said span { color: var(--muted); }
.gate.open { background: var(--bad-soft); }
.gate pre { background: var(--panel); font-size: 12px; }
.note { text-align: center; font-size: 0.8rem; color: var(--muted); padding-top: 4px; }
.sent { display: block; font-size: 0.8rem; margin-top: 4px; padding: 0; min-height: 0; background: transparent; color: inherit; font-weight: 400; text-align: left; text-decoration: underline; text-underline-offset: 2px; border-radius: 0; }
.preview { position: fixed; z-index: 40; pointer-events: none; background: var(--panel); border-radius: 14px; box-shadow: var(--shadow); padding: 6px; max-width: min(360px, calc(100vw - 16px)); }
.preview img { display: block; max-width: 100%; max-height: 320px; border-radius: 9px; }
.preview iframe { display: block; width: 340px; height: 420px; border: 0; border-radius: 9px; background: #fff; }
.preview pre { max-height: 320px; overflow: hidden; font-size: 12px; }
.preview small { display: block; padding: 6px 8px; color: var(--muted); }

@media (hover: hover) {
  button:hover:not(:disabled) { filter: brightness(0.94); }
  .menu button:hover { background: var(--sunk); }
  .kept:hover { background: var(--sunk); }
  .kept button:hover:not(:disabled) { filter: none; }
  .kept .more { opacity: 0; }
  .kept:hover .more, .kept .more:focus-visible { opacity: 1; }
}
@media (prefers-reduced-motion: no-preference) {
  button { transition: transform 120ms, filter 120ms; }
  button:active:not(:disabled) { transform: scale(0.96); }
  .working::after { content: "…"; animation: blink 1.2s steps(2) infinite; }
  @keyframes blink { 50% { opacity: 0; } }
  .handed.live > summary i, .stand.working::before { animation: pulse 0.9s ease-in-out infinite alternate; }
  @keyframes pulse { to { opacity: 0.3; } }
  .menu { animation: pop 140ms cubic-bezier(0.2, 0.9, 0.3, 1); transform-origin: top right; }
  @keyframes pop { from { opacity: 0; transform: scale(0.9); } }
}
@media (max-width: 720px) { button { min-height: 44px; } }
`;
