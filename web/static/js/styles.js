// The workspace's own styles, in the feel of iOS. They live in the shadow root of <aios-app>.
import { css } from "../kit/vendor/lit.js";

export const styles = css`
:host { display: block; height: 100%; }
/* The workspace in the feel of iOS, phone first: a home screen of app tiles, a dock, grouped lists,
   sheets. Everything hangs on .aios. The apps inside bring their own design and stand in shadow roots.
   The tint is a step darker than the system blue, so text and filled buttons reach 4.5:1. */
.aios {
  --bg: #f2f2f7; --panel: #ffffff; --sunk: rgb(120 120 128 / 0.12); --ink: #000000; --muted: rgb(60 60 67 / 0.8);
  --line: rgb(60 60 67 / 0.18); --accent: #005fcc; --fill: #005fcc; --accent-ink: #ffffff; --accent-soft: rgb(0 95 204 / 0.18);
  --warn-soft: rgb(255 149 0 / 0.16); --bad: #c9001a; --bad-soft: rgb(255 59 48 / 0.14); --badge: #e5281c;
  --material: rgb(249 249 249 / 0.8); --shadow: 0 12px 40px rgb(0 0 0 / 0.16); --radius: 14px;
  --wall: linear-gradient(165deg, #dfe9fb 0%, #eef0f8 42%, #f2f2f7 100%);
  --strip: #e3e8f2; --glow: rgb(60 140 255 / 0.5); --glass: rgb(255 255 255 / 0.34); --glass-light: rgb(255 255 255 / 0.78); --glass-edge: rgb(255 255 255 / 0.7);
  height: 100%; display: grid; grid-template-rows: minmax(0, 1fr) auto; background: var(--bg); color: var(--ink);
  font: 16px/1.4 -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", Roboto, sans-serif;
  -webkit-font-smoothing: antialiased; color-scheme: light dark; accent-color: var(--accent); caret-color: var(--accent);
}
@media (prefers-color-scheme: dark) {
  .aios {
    --bg: #000000; --panel: #1c1c1e; --sunk: rgb(120 120 128 / 0.24); --ink: #ffffff; --muted: rgb(235 235 245 / 0.7);
    --line: rgb(84 84 88 / 0.6); --accent: #4da3ff; --fill: #0a6fdb; --accent-soft: rgb(10 132 255 / 0.3);
    --warn-soft: rgb(255 159 10 / 0.2); --bad: #ff6b61; --bad-soft: rgb(255 69 58 / 0.2); --badge: #e5281c;
    --material: rgb(30 30 30 / 0.76); --shadow: 0 12px 40px rgb(0 0 0 / 0.6);
    --wall: linear-gradient(165deg, #10203c 0%, #0b0f1a 45%, #000000 100%);
    --strip: #0a0d14; --glow: rgb(30 110 235 / 0.55); --glass: rgb(70 74 86 / 0.42); --glass-light: rgb(150 156 172 / 0.5); --glass-edge: rgb(255 255 255 / 0.2);
  }
}
.aios *, .aios *::before { box-sizing: border-box; }
/* The surface of an app: a drag marks nothing and lifts no picture. What is worth copying stays text. */
.aios { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.aios :is(input, textarea, code, .said, .fold p, .error) { user-select: text; -webkit-user-select: text; }
/* An app and the chat decide for themselves what in them is text: they do not take this over from the workspace. */
.aios .slot, .aios agent-chat { user-select: text; -webkit-user-select: text; }
.aios img, .aios svg { pointer-events: none; -webkit-user-drag: none; }
.aios a { -webkit-user-drag: none; }
.aios [hidden] { display: none !important; }
.aios ::selection { background: var(--accent-soft); }
.aios :focus-visible { outline: 3px solid var(--accent-soft); outline-offset: 2px; border-radius: 8px; }
.aios h1 { margin: 0; font-size: 2.1rem; font-weight: 700; letter-spacing: -0.02em; line-height: 1.15; text-wrap: balance; }
.aios h2 { margin: 0; font-size: 0.8rem; font-weight: 400; color: var(--muted); text-transform: uppercase; letter-spacing: 0.02em; padding: 0 16px; }
.aios p { margin: 0; }
.aios small { font-size: 0.82rem; color: var(--muted); }
.aios code { font: 0.82rem/1.5 ui-monospace, "SF Mono", Menlo, monospace; overflow-wrap: anywhere; }
svg.icon { width: 1.4em; height: 1.4em; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex-shrink: 0; }
.aios button, .aios select, .aios input, .aios textarea { font: inherit; color: inherit; }
.aios button { background: var(--sunk); color: var(--accent); border: 0; border-radius: 999px; min-height: 44px; padding: 8px 18px; font-weight: 500; cursor: pointer; }
.aios button.primary { background: var(--fill); color: var(--accent-ink); font-weight: 600; }
.aios button.quiet { background: transparent; padding: 8px 10px; }
.aios button.strong { font-weight: 650; }
.aios button.bad { color: var(--bad); }
.aios input, .aios select, .aios textarea { background: var(--sunk); border: 0; border-radius: 10px; padding: 9px 12px; min-height: 40px; width: 100%; }
.aios textarea { resize: vertical; field-sizing: content; }
.error { color: var(--bad); background: var(--bad-soft); padding: 10px 14px; border-radius: 10px; }

/* The screen and its pages. One page shows at a time. A place opened from its tile grows from there; a switch
   in the dock slides (slide.js). */
.screen { position: relative; min-height: 0; overflow: hidden; }
.page { position: absolute; inset: 0; overflow-y: auto; }
.page.inbox, .page.settings { padding: 28px 16px 48px; display: grid; gap: 18px; align-content: start; background: var(--bg); }
.page.inbox > *, .page.settings > * { width: 100%; max-width: 680px; margin-inline: auto; }
.page.stage { overflow: hidden; background: var(--bg); }
/* Every app fills the stage, one over the other: while one slides out and the next slides in, both are in sight. */
.slot { position: absolute; inset: 0; }
.page.agent { display: flex; flex-direction: column; background: var(--bg); }
/* Home: tiles in four columns on a phone, more as the window grows. */
.page.home { padding: 44px 18px 32px; background: var(--wall); display: grid; gap: 30px; align-content: start; }
.page.home > * { width: 100%; max-width: 760px; margin-inline: auto; }
.tiles { list-style: none; padding: 0; margin: 0 auto; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 26px 6px; }
.tile { display: grid; justify-items: center; gap: 7px; color: var(--ink); text-decoration: none; border-radius: 18px; padding: 2px; }
.tile-icon { position: relative; }
.app-icon { display: grid; place-items: center; width: 62px; aspect-ratio: 1; border-radius: 22.5%; color: #fff; font-size: 1.75rem; font-weight: 600; box-shadow: 0 6px 14px rgb(0 0 0 / 0.14), inset 0 0.5px 0 rgb(255 255 255 / 0.35); }
.app-icon svg.icon { width: 52%; height: 52%; stroke-width: 1.7; }
.app-icon.pic { background: none; overflow: hidden; }
.app-icon img { width: 100%; height: 100%; display: block; }
.app-icon.small { width: 30px; font-size: 0.95rem; box-shadow: none; border-radius: 7px; }
.tile-name { font-size: 0.75rem; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.badge { position: absolute; top: -6px; right: -8px; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 11px; background: var(--badge); color: #fff; font-style: normal; font-size: 0.8rem; font-weight: 600; display: grid; place-items: center; box-shadow: 0 1px 3px rgb(0 0 0 / 0.25); }
.hint { display: grid; gap: 10px; justify-items: start; padding: 16px; background: var(--material); border-radius: var(--radius); color: var(--muted); }

/* The dock, as on a phone: icons on a bar of glass that floats above a strip of its own. The strip glows
   in the workspace's tint and is set off by a hairline, so the dock never reads as part of the app above it. */
.dock { display: grid; place-items: center; padding: 10px 16px calc(10px + env(safe-area-inset-bottom)); z-index: 2;
  background: radial-gradient(90% 220% at 50% 135%, var(--glow) 0%, transparent 62%), var(--strip); box-shadow: inset 0 0.5px 0 var(--line); }
.glass { position: relative; display: flex; gap: 14px; padding: 9px 12px; border-radius: 27px; border: 0.5px solid var(--glass-edge);
  background: radial-gradient(130% 160% at 50% -20%, var(--glass-light) 0%, var(--glass) 62%);
  backdrop-filter: blur(28px) saturate(1.8); -webkit-backdrop-filter: blur(28px) saturate(1.8);
  box-shadow: 0 10px 28px rgb(0 0 0 / 0.16), 0 1px 3px rgb(0 0 0 / 0.1), inset 0 1px 0 var(--glass-edge); }
.dock a { position: relative; display: block; border-radius: 15px; text-decoration: none; }
.dock-icon, .dock .app-icon { display: grid; place-items: center; width: 52px; aspect-ratio: 1; border-radius: 22.5%; color: #fff; font-size: 1.5rem;
  box-shadow: 0 4px 10px rgb(0 0 0 / 0.18), inset 0 0.5px 0 rgb(255 255 255 / 0.4); }
.dock-icon svg.icon { width: 54%; height: 54%; stroke-width: 1.7; }
.dock a.apps .dock-icon { background: linear-gradient(180deg, #6e6e78, #3a3a42); }
.dock a.agent .dock-icon { background: linear-gradient(180deg, #2f9bff, #005fcc); }
.rule { width: 1px; align-self: stretch; margin: 6px 1px; background: var(--line); }
/* The dot under an icon: absent, a point for an app that runs, a bar for the place you are in. */
.dot { position: absolute; left: 50%; bottom: -7px; height: 4px; width: 4px; border-radius: 2px; background: var(--ink); opacity: 0; transform: translateX(-50%) scale(0.2); }
.dot.on { opacity: 0.45; transform: translateX(-50%) scale(1); }
/* The bar under the place you are in. It is one for the whole dock and glides to the next icon. */
.here { position: absolute; left: 0; bottom: 2px; width: 16px; height: 4px; margin-left: -8px; border-radius: 2px; background: var(--ink);
  opacity: 0.85; transform: translateX(var(--x, 0)); pointer-events: none; }

/* Grouped lists, as in the settings of a phone. */
.group { display: grid; gap: 7px; }
.cells { background: var(--panel); border-radius: var(--radius); overflow: hidden; }
.cell { display: flex; align-items: center; gap: 12px; padding: 11px 16px; min-height: 48px; }
.cells > * + * { box-shadow: inset 0 0.5px 0 var(--line); }
.cell .what { flex: 1; min-width: 0; display: grid; gap: 1px; overflow-wrap: anywhere; }
.cell .edit { display: flex; gap: 8px; flex: 1 1 60%; }
.aios button.cell.add { width: 100%; border-radius: 0; background: transparent; justify-content: flex-start; }
.cell.fold { display: block; }
.cell.fold summary { cursor: pointer; list-style: none; display: flex; }
.cell.fold p { margin-top: 8px; color: var(--muted); white-space: pre-wrap; overflow-wrap: anywhere; font-size: 0.92rem; }
.foot { padding: 0 16px; color: var(--muted); font-size: 0.82rem; }
/* The app Files: places, folders and files as rows to press; a file opens in a sheet. */
a.cell, .aios button.cell.file { color: var(--ink); text-decoration: none; width: 100%; border-radius: 0; background: transparent; text-align: left; font-weight: 400; }
.cell > svg.icon:first-child { color: var(--accent); }
.cell > svg.icon:last-child { color: var(--muted); width: 1.1em; height: 1.1em; }
.up { display: inline-flex; align-items: center; gap: 2px; color: var(--accent); text-decoration: none; margin-bottom: -8px; }
.doc form { gap: 10px; }
.doc img { max-width: 100%; max-height: 70dvh; border-radius: 10px; justify-self: center; }
.doc iframe { width: 100%; height: 70dvh; border: 0; border-radius: 10px; background: #fff; }
.doc pre { margin: 0; padding: 14px; border-radius: 10px; background: var(--panel); white-space: pre-wrap; overflow-wrap: anywhere; font: 0.9rem/1.5 ui-monospace, "SF Mono", Menlo, monospace; user-select: text; -webkit-user-select: text; }
.doc textarea { min-height: 50dvh; background: var(--panel); }
/* Fields inside a grouped list, as in the app Users. */
.field { display: grid; gap: 4px; padding: 10px 16px; font-size: 0.82rem; color: var(--muted); }
.field input { font-size: 1rem; color: var(--ink); }
.cells form > * + *, .cell.fold > * + * { box-shadow: inset 0 0.5px 0 var(--line); }
.cell.end { justify-content: flex-end; }
.cell.fold .inner, .cell.fold > .cell { margin: 8px -16px 0; }
label.cell input[type="checkbox"] { width: 22px; min-height: 22px; height: 22px; padding: 0; flex-shrink: 0; }
.ok { color: var(--accent); background: var(--accent-soft); padding: 10px 14px; border-radius: 10px; }

/* What waits in the inbox. */
.card { display: grid; gap: 10px; padding: 14px 16px; background: var(--panel); border-radius: var(--radius); }
.card header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
.said { overflow-wrap: anywhere; color: var(--muted); max-height: 40vh; overflow-y: auto; font-size: 0.95rem; }
.said p, .said ul, .said ol { margin: 0 0 0.5em; }
.said ul, .said ol { padding-left: 1.2em; }
.said :last-child { margin-bottom: 0; }
.said strong { color: var(--ink); font-weight: 600; }
.card footer { display: flex; justify-content: flex-end; gap: 8px; }
.empty { display: grid; gap: 6px; justify-items: center; text-align: center; padding: 56px 24px; color: var(--muted); }
.empty b { color: var(--ink); font-size: 1.15rem; }

/* A sheet: Cancel on the left, the title in the middle, the action on the right. */
dialog.sheet { border: 0; padding: 0; background: var(--bg); color: var(--ink); width: 100vw; max-width: 100vw; margin: auto 0 0; border-radius: 16px 16px 0 0; max-height: 92dvh; box-shadow: var(--shadow); }
dialog.sheet::backdrop { background: rgb(0 0 0 / 0.35); }
.sheet form { display: grid; gap: 12px; padding: 0 16px 24px; }
.sheet header { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; margin: 0 -8px; padding-top: 6px; position: sticky; top: 0; background: var(--bg); z-index: 1; }
.sheet header > :first-child { justify-self: start; }
.sheet header > :last-child { justify-self: end; }
.sheet label { display: grid; gap: 4px; padding: 10px 16px; font-size: 0.82rem; color: var(--muted); }
.sheet label > :not(span) { font-size: 1rem; color: var(--ink); }
.sheet label.cell { display: flex; }
.cell.days { flex-wrap: wrap; gap: 6px; }
.day { padding: 0; display: block; }
.day input { position: absolute; opacity: 0; width: 1px; height: 1px; min-height: 0; }
.day span { display: grid; place-items: center; min-width: 42px; height: 36px; border-radius: 18px; background: var(--sunk); color: var(--ink); font-size: 0.9rem; cursor: pointer; }
.day input:checked + span { background: var(--fill); color: var(--accent-ink); font-weight: 600; }
.day input:focus-visible + span { outline: 3px solid var(--accent-soft); outline-offset: 2px; }
.cell.times input { width: auto; flex: 1; }

@media (min-width: 720px) {
  .page.home { padding-top: 72px; gap: 40px; }
  .tiles { grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 34px 12px; }
  .app-icon { width: 72px; }
  .tile-name { font-size: 0.82rem; }
  dialog.sheet { width: min(560px, calc(100vw - 32px)); margin: auto; border-radius: 16px; }
  dialog.sheet.doc { width: min(820px, calc(100vw - 32px)); }
}
@media (hover: hover) {
  .aios button:hover:not(:disabled) { filter: brightness(0.94); }
  .tile:hover .app-icon, .dock a:hover .app-icon { filter: brightness(1.06); }
  .dock a:hover .dock-icon { filter: brightness(1.08); }
}
@media (prefers-reduced-motion: no-preference) {
  .aios button, .app-icon, .dock-icon { transition: transform 140ms cubic-bezier(0.2, 0.9, 0.3, 1), filter 140ms; }
  .dot { transition: opacity 220ms, transform 320ms cubic-bezier(0.3, 1.5, 0.5, 1); }
  /* In step with the screen: the same time and the same curve as the slide (slide.js). */
  .here.placed { transition: transform 520ms cubic-bezier(0.32, 0.72, 0, 1); }
  /* An app joins the dock: it grows out of nothing with a spring and pushes the bar wider. */
  .dock a.run { animation: arrive 460ms cubic-bezier(0.3, 1.45, 0.5, 1) both; }
  @keyframes arrive { from { max-width: 0; margin-left: -14px; opacity: 0; transform: scale(0.2) translateY(18px); } to { max-width: 60px; } }
  /* The app that was just started bounces once, as it does while it opens. */
  .dock a.launch .app-icon { animation: bounce 820ms cubic-bezier(0.3, 0, 0.3, 1) 120ms; }
  @keyframes bounce { 0%, 100% { transform: translateY(0); } 22% { transform: translateY(-16px); } 44% { transform: translateY(0); } 62% { transform: translateY(-7px); } 80% { transform: translateY(0); } }
  .aios button:active:not(:disabled), .tile:active .app-icon, .dock a:active .dock-icon, .dock a:active .app-icon { transform: scale(0.94); }
  .page.opening { animation: open 340ms cubic-bezier(0.16, 1, 0.3, 1); }
  @keyframes open { from { transform: scale(0.12); opacity: 0; border-radius: 80px; filter: blur(6px); } }
  dialog.sheet[open] { animation: sheet 280ms cubic-bezier(0.16, 1, 0.3, 1); }
  @keyframes sheet { from { transform: translateY(40px); opacity: 0; } }
}
`;
