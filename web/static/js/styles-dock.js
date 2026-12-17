// The look of the dock, and how it steps aside inside an app.
import { css } from "../kit/vendor/lit.js";

export const dockStyles = css`
/* The dock, as on a tablet: icons on a bar of glass that floats over whatever is shown, with no ground of its
   own. Only the glass takes the pointer: beside it a click reaches the app below. A page keeps its last lines
   clear of it with --dock-room (styles.js); an app that fills the screen lies under it. */
.dock { position: absolute; inset: auto 0 0; display: grid; place-items: center; padding: 10px 16px calc(10px + env(safe-area-inset-bottom)); z-index: 2; pointer-events: none; }
/* The glass is a thick, clear pane: what lies behind it stays in sight, softened and richer in colour. Light
   catches its edge, bright where it falls in at the top left and again where it leaves at the bottom right,
   and gathers just inside the rim, as in a lens; the lower half lies in the pane's own shade. */
.glass { pointer-events: auto; position: relative; display: flex; min-width: 0; max-width: 100%; padding: 9px 12px; border-radius: 27px;
  background: radial-gradient(120% 95% at 22% -35%, var(--glass-light) 0%, transparent 62%), linear-gradient(180deg, var(--glass) 0%, var(--glass) 55%, var(--glass-shade) 100%);
  /* --lens: where the browser can, the glass also bends what lies behind it (lens.js), and softens it less. */
  backdrop-filter: var(--lens,) blur(var(--glass-blur, 16px)) saturate(2) brightness(1.08); -webkit-backdrop-filter: blur(16px) saturate(2) brightness(1.08);
  box-shadow: 0 14px 34px rgb(0 0 0 / 0.2), 0 2px 6px rgb(0 0 0 / 0.12),
    inset 0 0 0 0.5px var(--glass-edge), inset 0 0 14px var(--glass-glow), inset 0 1.5px 1px -0.5px var(--glass-shine), inset 0 -1px 1px -0.5px var(--glass-edge); }
/* The rim: a hairline that is bright only where the light meets it. */
.glass::before { content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 1px; pointer-events: none;
  background: linear-gradient(125deg, var(--glass-shine) 0%, transparent 26%, transparent 70%, var(--glass-shine) 100%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); opacity: 0.85; }
/* The icons stand in a row inside the glass. Where they are more than the screen is wide, the row is wiped
   sideways beneath a glass that stays as wide as the screen, and fades at the side where more icons wait. Its
   room reaches above and below the glass, so an icon that bounces or the dot under it is not cut off. */
.row { position: relative; display: flex; gap: 14px; min-width: 0; overflow-x: auto; overscroll-behavior-x: contain;
  scrollbar-width: none; padding-block: 18px 9px; margin-block: -18px -9px; }
.row::-webkit-scrollbar { display: none; }
/* At either end the row keeps room as wide as the fade, so the first and the last icon are seen whole. */
.row.wide { padding-inline: 16px; margin-inline: -6px; -webkit-mask: linear-gradient(90deg, transparent, #000 12px, #000 calc(100% - 12px), transparent);
  mask: linear-gradient(90deg, transparent, #000 12px, #000 calc(100% - 12px), transparent); }
.dock a { position: relative; display: block; border-radius: 15px; text-decoration: none; cursor: pointer; }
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


/* A phone or a tablet: the dock a little smaller. A tablet counts as one whatever it says of its pointer: by its
   touch screen, or by a screen no wider than 1024px (an iPad with a keyboard and trackpad says it has a mouse). */
@media (max-width: 1024px), (any-pointer: coarse) {
  .dock { padding-inline: 10px; }
  .glass { padding: 8px 10px; border-radius: 25px; }
  .row { gap: 11px; }
  .dock-icon, .dock .app-icon { width: 48px; }
}

/* Inside an app the screen is the app's: with a pointer the dock lies below the bottom edge and comes up
   when the pointer meets that edge, or when the keyboard reaches one of its icons. It leaves a moment after
   the pointer has left it. Only a computer has such a pointer: wider than 1024px, with a mouse or a trackpad
   and no touch screen. On a phone or a tablet the dock stays; where a browser cannot ask this, too. */
.edge { display: none; }
@media (hover: hover) and (pointer: fine) and (min-width: 1025px) and (not (any-pointer: coarse)) {
  .aios.away { --dock-room: 0px; }
  .away .edge { display: block; position: absolute; inset: auto 0 0; height: 5px; z-index: 3; }
  .away .dock { transform: translateY(100%); }
  .away .edge:hover + .dock, .away .dock:hover, .away .dock:focus-within { transform: none; }
}
@media (hover: hover) and (pointer: fine) and (min-width: 1025px) and (not (any-pointer: coarse)) and (prefers-reduced-motion: no-preference) {
  .away .dock { transition: transform 300ms cubic-bezier(0.32, 0.72, 0, 1) 450ms; }
  .away .edge:hover + .dock, .away .dock:hover, .away .dock:focus-within { transition: transform 260ms cubic-bezier(0.16, 1, 0.3, 1); }
}
`;
