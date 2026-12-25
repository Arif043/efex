// The workspace's own styles, in the feel of iOS. They live in the shadow root of <efex-app>.
import { css, unsafeCSS } from "../kit/vendor/lit.js";

// The wallpaper, drawn by web/wallpaper.py, from where this file is served, also below a prefix.
const wall = (name) => unsafeCSS(JSON.stringify(new URL(`../img/wall-${name}.svg`, import.meta.url).href));

export const styles = css`
/* Light, dark, or as the system has it (look.js sets the attribute). Colours are written with light-dark(),
   so they follow the scheme, and every app inside inherits it. The wallpaper is a picture and is chosen here. */
:host { display: block; height: 100%; --picture: url(${wall("day")}); }
:host([scheme="light"]) { color-scheme: light; }
:host([scheme="dark"]) { color-scheme: dark; --picture: url(${wall("night")}); }
@media (prefers-color-scheme: dark) { :host(:not([scheme="light"])) { --picture: url(${wall("night")}); } }
/* A wallpaper of the user's own: the names of the tiles take the colour that reads on it. */
:host([wall-ink]) .page.home { color: var(--ink); }
:host([wall-ink="light"]) .page.home { --ink: #ffffff; text-shadow: 0 1px 4px rgb(0 0 0 / 0.55); }
:host([wall-ink="dark"]) .page.home { --ink: #000000; text-shadow: 0 1px 4px rgb(255 255 255 / 0.5); }
/* The workspace in the feel of iOS, phone first: a home screen of app tiles, a dock, grouped lists,
   sheets. Everything hangs on .efex. The apps inside bring their own design and stand in shadow roots.
   The tint is a step darker than the system blue, so text and filled buttons reach 4.5:1. */
.efex {
  --bg: light-dark(#f2f2f7, #000000); --panel: light-dark(#ffffff, #1c1c1e); --sunk: light-dark(rgb(120 120 128 / 0.12), rgb(120 120 128 / 0.24)); --ink: light-dark(#000000, #ffffff); --muted: light-dark(rgb(60 60 67 / 0.8), rgb(235 235 245 / 0.7));
  --line: light-dark(rgb(60 60 67 / 0.18), rgb(84 84 88 / 0.6)); --accent: light-dark(#005fcc, #4da3ff); --fill: light-dark(#005fcc, #0a6fdb); --accent-ink: #ffffff; --accent-soft: light-dark(rgb(0 95 204 / 0.18), rgb(10 132 255 / 0.3));
  --warn-soft: light-dark(rgb(255 149 0 / 0.16), rgb(255 159 10 / 0.2)); --bad: light-dark(#c9001a, #ff6b61); --bad-soft: light-dark(rgb(255 59 48 / 0.14), rgb(255 69 58 / 0.2)); --badge: #e5281c;
  --material: light-dark(rgb(249 249 249 / 0.8), rgb(30 30 30 / 0.76)); --shadow: 0 12px 40px light-dark(rgb(0 0 0 / 0.16), rgb(0 0 0 / 0.6)); --radius: 14px;
  --wall: linear-gradient(165deg, light-dark(#dfe9fb, #10203c) 0%, light-dark(#eef0f8, #0b0f1a) 44%, light-dark(#f2f2f7, #000000) 100%);
  --glass: light-dark(rgb(255 255 255 / 0.2), rgb(62 66 80 / 0.28)); --glass-light: light-dark(rgb(255 255 255 / 0.5), rgb(168 174 194 / 0.3));
  --glass-shine: light-dark(rgb(255 255 255 / 0.95), rgb(255 255 255 / 0.55)); --glass-glow: light-dark(rgb(255 255 255 / 0.4), rgb(255 255 255 / 0.09)); --glass-shade: light-dark(rgb(40 50 80 / 0.1), rgb(0 0 0 / 0.28)); --glass-edge: light-dark(rgb(255 255 255 / 0.7), rgb(255 255 255 / 0.2));
  /* The dock lies over the screen (styles-dock.js). --dock-room is the room a page leaves free for it at its bottom. */
  --dock-room: calc(92px + env(safe-area-inset-bottom));
  height: 100%; position: relative; overflow: hidden; display: grid; grid-template-rows: minmax(0, 1fr); background: var(--bg); color: var(--ink);
  font: 16px/1.4 -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", Roboto, sans-serif;
  -webkit-font-smoothing: antialiased; accent-color: var(--accent); caret-color: var(--accent);
}
.efex *, .efex *::before { box-sizing: border-box; }
/* The surface of an app: a drag marks nothing and lifts no picture. What is worth copying stays text. */
.efex { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
/* An app and the chat decide for themselves what in them is text: they do not take this over from the workspace. */
.efex .slot, .efex agent-chat { user-select: text; -webkit-user-select: text; }
.efex img, .efex svg { pointer-events: none; -webkit-user-drag: none; }
.efex a { -webkit-user-drag: none; }
.efex [hidden] { display: none !important; }
.efex ::selection { background: var(--accent-soft); }
.efex :focus-visible { outline: 3px solid var(--accent-soft); outline-offset: 2px; border-radius: 8px; }
svg.icon { width: 1.4em; height: 1.4em; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex-shrink: 0; }

/* The screen and its pages. One page shows at a time. A place opened from its tile grows from there; a switch
   in the dock slides (slide.js). */
.screen { position: relative; min-height: 0; overflow: hidden; }
.page { position: absolute; inset: 0; overflow-y: auto; }
/* The pages of the workspace itself are roomier than an app at a desk: larger words, higher rows, rounder boxes, on one
   measure. With a finger the sizes of the design system for a touch screen stand as they are. */
.page:is(.inbox, .automations, .settings, .users, .files, .store, .vault, .backups, .record, .monitor, .setup) { --page-width: 760px; --ui-box: 18px; }
@media not (pointer: coarse) {
  .page:is(.agent, .inbox, .automations, .settings, .users, .files, .store, .vault, .backups, .record, .monitor, .setup) { --ui-size: 15px; --ui-small: 12.5px; --ui-pad: 18px; --ui-row: 54px; --ui-height: 32px; --ui-radius: 9px; }
}
.page:is(.inbox, .automations, .settings, .users, .files, .store, .vault, .backups, .record, .monitor, .setup) { padding: 28px 16px calc(48px + var(--dock-room)); display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; align-content: start; background: var(--bg); }
/* The setup stands alone: nothing leads away from it but its own buttons. */
.at-setup > :is(.dock, .edge) { display: none; }
.page.setup { padding-bottom: calc(28px + env(safe-area-inset-bottom)); }
.page.stage { overflow: hidden; background: var(--bg); }
/* Every app fills the stage, one over the other: while one slides out and the next slides in, both are in sight. */
.slot { position: absolute; inset: 0; }
.page.agent { display: flex; flex-direction: column; background: var(--bg); padding-bottom: var(--dock-room); }
/* The wallpaper lies behind this page (styles-wall.js): by default hills under a low sun, whose sky is the
   wall the tiles stand on, so their names stay readable. */
.page.home { background: var(--wall); overflow: hidden; }  /* the pages of the menu fill it to its edges (styles-home.js) */
.page.home > ui-note { width: 100%; max-width: 760px; margin-inline: auto; }

/* The pages are built from the design system (ui/): its accent is the workspace's. Each page is an element
   of its own (styles-page.js); the colours above come down to it as variables. */
.efex { --ui-accent: var(--accent); --ui-fill: var(--fill); }



@media (hover: hover) {
  .dock a:hover .app-icon { filter: brightness(1.06); }
  .dock a:hover .dock-icon { filter: brightness(1.08); }
}
@media (prefers-reduced-motion: no-preference) {
  .dock-icon { transition: transform 140ms cubic-bezier(0.2, 0.9, 0.3, 1), filter 140ms; }
  .dot { transition: opacity 220ms, transform 320ms cubic-bezier(0.3, 1.5, 0.5, 1); }
  /* In step with the screen: the same time and the same curve as the slide (slide.js). */
  .here.placed { transition: transform 520ms cubic-bezier(0.32, 0.72, 0, 1); }
  /* An app joins the dock: it grows out of nothing with a spring and pushes the bar wider. */
  .dock a.run { animation: arrive 460ms cubic-bezier(0.3, 1.45, 0.5, 1) both; }
  @keyframes arrive { from { max-width: 0; margin-left: -14px; opacity: 0; transform: scale(0.2) translateY(18px); } to { max-width: 60px; } }
  /* The app that was just started bounces once, as it does while it opens. */
  .dock a.launch .app-icon { animation: bounce 820ms cubic-bezier(0.3, 0, 0.3, 1) 120ms; }
  @keyframes bounce { 0%, 100% { transform: translateY(0); } 22% { transform: translateY(-16px); } 44% { transform: translateY(0); } 62% { transform: translateY(-7px); } 80% { transform: translateY(0); } }
  .dock a:active .dock-icon, .dock a:active .app-icon { transform: scale(0.94); }
  .page.opening { animation: open 340ms cubic-bezier(0.16, 1, 0.3, 1); }
  /* The page is see-through only while it is still small: grown half way it would let the wallpaper and the
     tiles shine through everything it shows. */
  @keyframes open { from { transform: scale(0.12); opacity: 0; border-radius: 80px; filter: blur(6px); } 12% { opacity: 1; filter: none; } }
}
`;
