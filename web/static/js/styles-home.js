// The look of the app menu: tiles in four columns on a phone, more as the window grows. The wallpaper lies
// behind it; the colour of the names comes from the workspace, which knows what reads on the wallpaper.
import { css } from "../kit/vendor/lit.js";

export const homeStyles = css`
/* The menu fills the screen to its edges, so its pages slide across all of it and nothing that moves in it is cut
   short of the screen's edge. The room around the tiles of a page is its padding: home.js measures what is left. */
:host { display: block; position: absolute; inset: 0; max-width: none; margin: 0; --top: 44px; --side: 18px; --bottom: calc(var(--dock-room) + 52px); }
.menu { position: absolute; inset: 0; }
.said { position: absolute; left: var(--side); right: var(--side); bottom: var(--bottom); display: grid; gap: 10px; justify-items: center; }
.said > * { width: min(560px, 100%); }
.tiles { list-style: none; padding: 0; margin: 0 auto; width: 100%; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 26px 6px; }
/* The pages of the menu (pages.js), side by side: a swipe moves to the next and it snaps into place. Each page
   places its tiles itself, by their cells; rows are as high as home.js counts with (CELLS). The page beyond
   the last one is there only while a tile is carried, to put it onto a new page. */
.pages, .pager { position: absolute; inset: 0; }
.pager { display: flex; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; overscroll-behavior-x: contain; scrollbar-width: none; }
.pager::-webkit-scrollbar { display: none; }
.tiles.paged { flex: 0 0 100%; box-sizing: border-box; padding: var(--top) var(--side) var(--bottom); scroll-snap-align: start; scroll-snap-stop: always; align-content: start; }
.menu:not(.arranging) .spare { display: none; }
/* While a tile is carried, the edges of the pages beside this one stand at the sides of the screen, as panes of
   glass with an arrow: carried there the tile turns the page. The one it rests at grows and lights up while the
   page is about to turn (home.js TURN_MS). The edge on the right leads to a new page after the last. */
.edge { position: absolute; top: var(--top); bottom: var(--bottom); width: 28px; display: grid; place-items: center; pointer-events: none; opacity: 0;
  color: var(--ink); background: radial-gradient(120% 60% at 50% 0%, var(--glass-light) 0%, transparent 70%), linear-gradient(180deg, var(--glass) 0%, var(--glass-shade) 100%);
  backdrop-filter: blur(14px) saturate(1.8); -webkit-backdrop-filter: blur(14px) saturate(1.8);
  box-shadow: 0 6px 18px rgb(0 0 0 / 0.18), inset 0 0 0 0.5px var(--glass-edge), inset 0 1.5px 1px -0.5px var(--glass-shine); }
.edge[data-toward="-1"] { left: 0; border-radius: 0 18px 18px 0; transform: translateX(-100%); transform-origin: left; }  /* comes in from the side, grows inward */
.edge[data-toward="1"] { right: 0; border-radius: 18px 0 0 18px; transform: translateX(100%); transform-origin: right; }
.edge svg.icon { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; opacity: 0.8; }
.menu.arranging .edge { opacity: 1; transform: none; }
.menu.arranging .edge.near { background: var(--accent-soft); transform: scaleX(1.5); }
.menu.arranging .edge.near svg.icon { opacity: 1; }
@media (prefers-reduced-motion: no-preference) {
  .edge { transition: opacity 200ms ease-out, transform 260ms cubic-bezier(0.2, 0.9, 0.3, 1), background 200ms; }
  .menu.arranging .edge.near svg.icon { animation: nudge 600ms ease-in-out infinite alternate; }
  .edge[data-toward="-1"].near svg.icon { animation-direction: alternate-reverse; }
  @keyframes nudge { from { translate: -2px 0; } to { translate: 2px 0; } }
}
/* Under the pages: the search, for whoever has no keys to open it with, and a dot for each page. */
.foot { position: absolute; left: 0; right: 0; bottom: calc(var(--dock-room) + 8px); display: flex; justify-content: center; align-items: center; gap: 10px; pointer-events: none; }
.foot > * { pointer-events: auto; }
.search { position: relative; display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 13px 0 10px; border: 0; border-radius: 15px; cursor: pointer;
  font: inherit; font-size: 0.8125rem; font-weight: 500; color: var(--ink); background: var(--material); text-shadow: none;
  backdrop-filter: blur(16px) saturate(1.8); -webkit-backdrop-filter: blur(16px) saturate(1.8); box-shadow: inset 0 0 0 0.5px var(--glass-edge), 0 2px 10px rgb(0 0 0 / 0.12); }
.search::before { content: ""; position: absolute; inset: -7px; }  /* a finger needs more room than the eye */
.search svg { width: 15px; height: 15px; }
.search:focus-visible { outline: 3px solid var(--accent-soft); }
.dots { display: flex; gap: 2px; }
.dots button { width: 22px; height: 22px; padding: 0; border: 0; background: none; cursor: pointer; display: grid; place-items: center; }
.dots button::after { content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor; opacity: 0.35; box-shadow: 0 1px 3px rgb(0 0 0 / 0.25); }
.dots button.here::after { opacity: 1; }
.dots button { color: var(--ink); }
/* A widget (widget.js) takes the cells of tiles: small 2×2, medium 4×2, large 4×4. */
.is-widget { -webkit-touch-callout: none; user-select: none; -webkit-user-select: none; }
.is-widget .tile-icon { display: block; height: 100%; }
.tile { display: grid; justify-items: center; align-content: start; gap: 7px; color: var(--ink); text-decoration: none; border-radius: 18px; padding: 2px; cursor: pointer;
  -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }  /* a touch marks nothing, and a long one opens the menu of the workspace, not the browser's */
.tile-icon { position: relative; }
/* Dragging (drag.js): the tile that is lifted fades where it stood and follows the pointer as a picture of itself.
   The tile it would join grows, the place it would take is marked by a bar at that side. */
.tiles li { position: relative; }
.lifted { opacity: 0.25; }
.held .tile-icon { transform: scale(1.12); }  /* a finger has rested on it: it can be dragged now */
/* Where the carried tile would go (home.js preview): a pane of glass as large as what it takes, its picture and
   name left out. */
.lifted.footprint { opacity: 1; }
.footprint .tile-icon > *, .footprint .tile-name { visibility: hidden; }
.footprint .tile-icon { border-radius: 22.5%; background: linear-gradient(180deg, var(--glass) 0%, var(--glass-shade) 100%);
  box-shadow: inset 0 0 0 1.5px var(--glass-edge), inset 0 0 14px var(--glass-glow); }
.footprint.is-widget .tile-icon { border-radius: 22px; }
.ghost { filter: drop-shadow(0 14px 22px rgb(0 0 0 / 0.35)); }
.ghost .tile-name, .ghost .badge { visibility: hidden; }
.aim-into .tile-icon { transform: scale(1.16); }
.aim-into .app-icon, .aim-into .stack { outline: 3px solid var(--accent-soft); outline-offset: 4px; }
/* A folder (folders.js): on its tile small pictures of what it holds, on a pane of glass. Opened it lies over the menu. */
.stack { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: 1fr; gap: 9%; padding: 14%; width: 62px; aspect-ratio: 1; border-radius: 22.5%; }
/* Glass, as the dock is (styles-dock.js): what lies behind stays in sight, softened; light catches the upper rim. */
.stack, .panel { background: radial-gradient(120% 95% at 22% -35%, var(--glass-light) 0%, transparent 62%), linear-gradient(180deg, var(--glass) 0%, var(--glass) 55%, var(--glass-shade) 100%); }
.stack { backdrop-filter: blur(14px) saturate(1.9) brightness(1.06); -webkit-backdrop-filter: blur(14px) saturate(1.9) brightness(1.06);
  box-shadow: 0 6px 14px rgb(0 0 0 / 0.16), inset 0 0 0 0.5px var(--glass-edge), inset 0 0 10px var(--glass-glow), inset 0 1.5px 1px -0.5px var(--glass-shine); }
.stack .held { display: block; min-width: 0; }
.stack .app-icon.small { width: 100%; border-radius: 26%; font-size: 0.55rem; }
/* The picture of a panel that fades (home-motion.js): its tiles are not shown twice, they fly back to the menu. */
.leaving { pointer-events: none; }
.leaving li { visibility: hidden; }
.opened { position: fixed; inset: 0; z-index: 20; display: grid; place-items: center; padding: 16px; background: rgb(0 0 0 / 0.3);
  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); text-shadow: none; }
.panel { width: min(560px, 100%); display: grid; gap: 20px; padding: 26px 20px 30px; border-radius: 30px; color: var(--ink); transform-origin: center;
  backdrop-filter: blur(26px) saturate(1.8) brightness(1.04); -webkit-backdrop-filter: blur(26px) saturate(1.8) brightness(1.04);
  box-shadow: 0 26px 70px rgb(0 0 0 / 0.38), inset 0 0 0 0.5px var(--glass-edge), inset 0 0 22px var(--glass-glow), inset 0 1.5px 1px -0.5px var(--glass-shine); }
.panel .tile { color: inherit; }
.name { font: inherit; font-size: 1.45rem; font-weight: 700; text-align: center; color: inherit; background: none; border: 0; border-radius: 10px; padding: 4px 8px; min-width: 0; user-select: text; -webkit-user-select: text; }
.name:focus-visible { outline: 3px solid var(--accent-soft); }
.tile-name { font-size: 0.75rem; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.badge { position: absolute; top: -6px; right: -8px; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 11px; background: var(--badge); color: #fff; font-style: normal; font-size: 0.8rem; font-weight: 600; display: grid; place-items: center; box-shadow: 0 1px 3px rgb(0 0 0 / 0.25); }
.hint { display: grid; gap: 10px; justify-items: start; padding: 16px; background: var(--material); border-radius: var(--radius); color: var(--muted); text-shadow: none; }
@media (min-width: 720px) {
  .stack { width: 72px; }
  :host { --top: 72px; --side: max(40px, (100% - 1180px) / 2); }  /* on a very wide screen the tiles keep to a measure */
  .edge { width: 38px; }
  .tiles { grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 34px 12px; }
  .tile-name { font-size: 0.82rem; }
}
/* While a tile is carried every tile jiggles, as on a phone: they are loose now and can take another place. Each
   second one is half a beat behind and a little slower, so they do not sway as one. The picture itself jiggles,
   not the tile around it, which may be growing because it is aimed at. */
@media (prefers-reduced-motion: no-preference) {
  .arranging .tiles > li:not(.lifted) :is(.app-icon, .stack, efex-widget) { animation: jiggle 130ms ease-in-out infinite alternate; }
  .arranging .tiles > li:nth-child(2n):not(.lifted) :is(.app-icon, .stack, efex-widget) { animation-duration: 150ms; animation-delay: -75ms; }
  .ghost :is(.app-icon, .stack, efex-widget) { animation: jiggle 140ms ease-in-out infinite alternate; }  /* the one that is carried jiggles too */
  .arranging .stack .app-icon, .ghost .stack .app-icon { animation: none; }
  @keyframes jiggle { from { transform: rotate(-2deg); } to { transform: rotate(2deg); } }
}
@media (hover: hover) { .tile:hover .app-icon { filter: brightness(1.06); } }
@media (prefers-reduced-motion: no-preference) { .tile:active .app-icon { transform: scale(0.94); } .tile-icon { transition: transform 160ms cubic-bezier(0.2, 0.9, 0.3, 1); } }
`;
