// The workspace's own styles, in the feel of iOS. They live in the shadow root of <aios-app>.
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
   sheets. Everything hangs on .aios. The apps inside bring their own design and stand in shadow roots.
   The tint is a step darker than the system blue, so text and filled buttons reach 4.5:1. */
.aios {
  --bg: light-dark(#f2f2f7, #000000); --panel: light-dark(#ffffff, #1c1c1e); --sunk: light-dark(rgb(120 120 128 / 0.12), rgb(120 120 128 / 0.24)); --ink: light-dark(#000000, #ffffff); --muted: light-dark(rgb(60 60 67 / 0.8), rgb(235 235 245 / 0.7));
  --line: light-dark(rgb(60 60 67 / 0.18), rgb(84 84 88 / 0.6)); --accent: light-dark(#005fcc, #4da3ff); --fill: light-dark(#005fcc, #0a6fdb); --accent-ink: #ffffff; --accent-soft: light-dark(rgb(0 95 204 / 0.18), rgb(10 132 255 / 0.3));
  --warn-soft: light-dark(rgb(255 149 0 / 0.16), rgb(255 159 10 / 0.2)); --bad: light-dark(#c9001a, #ff6b61); --bad-soft: light-dark(rgb(255 59 48 / 0.14), rgb(255 69 58 / 0.2)); --badge: #e5281c;
  --material: light-dark(rgb(249 249 249 / 0.8), rgb(30 30 30 / 0.76)); --shadow: 0 12px 40px light-dark(rgb(0 0 0 / 0.16), rgb(0 0 0 / 0.6)); --radius: 14px;
  --wall: linear-gradient(165deg, light-dark(#dfe9fb, #10203c) 0%, light-dark(#eef0f8, #0b0f1a) 44%, light-dark(#f2f2f7, #000000) 100%);
  --strip: light-dark(#e3e8f2, #0a0d14); --glow: light-dark(rgb(60 140 255 / 0.5), rgb(30 110 235 / 0.55)); --glass: light-dark(rgb(255 255 255 / 0.34), rgb(70 74 86 / 0.42)); --glass-light: light-dark(rgb(255 255 255 / 0.78), rgb(150 156 172 / 0.5)); --glass-edge: light-dark(rgb(255 255 255 / 0.7), rgb(255 255 255 / 0.2));
  height: 100%; display: grid; grid-template-rows: minmax(0, 1fr) auto; background: var(--bg); color: var(--ink);
  font: 16px/1.4 -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", Roboto, sans-serif;
  -webkit-font-smoothing: antialiased; accent-color: var(--accent); caret-color: var(--accent);
}
.aios *, .aios *::before { box-sizing: border-box; }
/* The surface of an app: a drag marks nothing and lifts no picture. What is worth copying stays text. */
.aios { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.aios :is(code, .said, .ran) { user-select: text; -webkit-user-select: text; }
/* An app and the chat decide for themselves what in them is text: they do not take this over from the workspace. */
.aios .slot, .aios agent-chat { user-select: text; -webkit-user-select: text; }
.aios img, .aios svg { pointer-events: none; -webkit-user-drag: none; }
.aios a { -webkit-user-drag: none; }
.aios [hidden] { display: none !important; }
.aios ::selection { background: var(--accent-soft); }
.aios :focus-visible { outline: 3px solid var(--accent-soft); outline-offset: 2px; border-radius: 8px; }
.aios h1 { margin: 0; font-size: 2.1rem; font-weight: 700; letter-spacing: -0.02em; line-height: 1.15; text-wrap: balance; }
.aios p { margin: 0; }
.aios small { font-size: 0.82rem; color: var(--muted); }
.aios code { font: 0.82rem/1.5 ui-monospace, "SF Mono", Menlo, monospace; overflow-wrap: anywhere; }
svg.icon { width: 1.4em; height: 1.4em; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex-shrink: 0; }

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
/* The wallpaper lies behind this page (styles-wall.js): by default hills under a low sun, whose sky is the
   wall the tiles stand on, so their names stay readable. */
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

/* Grouped lists, as in the settings of a phone. */
/* The pages are built from the design system (ui/): its accent is the workspace's. */
.aios { --ui-accent: var(--accent); --ui-fill: var(--fill); }
.page.settings { gap: 24px; }
ui-input.long { width: 240px; max-width: 100%; }
ui-row span[slot="lead"], ui-fold span[slot="lead"] { display: flex; color: var(--accent); }
.ran { margin: 0; color: var(--ui-muted); font-size: var(--ui-small); white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
/* The other pages of the workspace stand on the same measure as the settings. */
.page.inbox { gap: 14px; }
.foot { padding: 0 16px; color: var(--muted); font-size: 0.82rem; }
/* The app Files: places, folders and files as rows to press; a file opens in a sheet. */
.up { display: inline-flex; align-items: center; gap: 2px; color: var(--accent); text-decoration: none; margin-bottom: -8px; }
.doc img { max-width: 100%; max-height: 70dvh; border-radius: 10px; justify-self: center; }
.doc iframe { width: 100%; height: 70dvh; border: 0; border-radius: 10px; background: #fff; }
.doc pre { margin: 0; padding: 14px; border-radius: 10px; background: var(--panel); white-space: pre-wrap; overflow-wrap: anywhere; font: 0.9rem/1.5 ui-monospace, "SF Mono", Menlo, monospace; user-select: text; -webkit-user-select: text; }

.said { overflow-wrap: anywhere; color: var(--muted); max-height: 40vh; overflow-y: auto; font-size: 0.95rem; }
.said p, .said ul, .said ol { margin: 0 0 0.5em; }
.said ul, .said ol { padding-left: 1.2em; }
.said :last-child { margin-bottom: 0; }
.said strong { color: var(--ink); font-weight: 600; }


@media (min-width: 720px) {
  .page.home { padding-top: 72px; gap: 40px; }
  .tiles { grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 34px 12px; }
  .app-icon { width: 72px; }
  .tile-name { font-size: 0.82rem; }
}
@media (hover: hover) {
  .tile:hover .app-icon, .dock a:hover .app-icon { filter: brightness(1.06); }
  .dock a:hover .dock-icon { filter: brightness(1.08); }
}
@media (prefers-reduced-motion: no-preference) {
  .app-icon, .dock-icon { transition: transform 140ms cubic-bezier(0.2, 0.9, 0.3, 1), filter 140ms; }
  .dot { transition: opacity 220ms, transform 320ms cubic-bezier(0.3, 1.5, 0.5, 1); }
  /* In step with the screen: the same time and the same curve as the slide (slide.js). */
  .here.placed { transition: transform 520ms cubic-bezier(0.32, 0.72, 0, 1); }
  /* An app joins the dock: it grows out of nothing with a spring and pushes the bar wider. */
  .dock a.run { animation: arrive 460ms cubic-bezier(0.3, 1.45, 0.5, 1) both; }
  @keyframes arrive { from { max-width: 0; margin-left: -14px; opacity: 0; transform: scale(0.2) translateY(18px); } to { max-width: 60px; } }
  /* The app that was just started bounces once, as it does while it opens. */
  .dock a.launch .app-icon { animation: bounce 820ms cubic-bezier(0.3, 0, 0.3, 1) 120ms; }
  @keyframes bounce { 0%, 100% { transform: translateY(0); } 22% { transform: translateY(-16px); } 44% { transform: translateY(0); } 62% { transform: translateY(-7px); } 80% { transform: translateY(0); } }
  .tile:active .app-icon, .dock a:active .dock-icon, .dock a:active .app-icon { transform: scale(0.94); }
  .page.opening { animation: open 340ms cubic-bezier(0.16, 1, 0.3, 1); }
  @keyframes open { from { transform: scale(0.12); opacity: 0; border-radius: 80px; filter: blur(6px); } }
}
`;
