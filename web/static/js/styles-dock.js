// The look of the dock, and how it steps aside inside an app.
import { css } from "../kit/vendor/lit.js";

export const dockStyles = css`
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

.aios select.pick { width: auto; max-width: 60%; }
/* A label that is pressed like a button: it holds the field that takes a file. */
.aios label.button { display: inline-flex; align-items: center; min-height: 40px; padding: 0 14px; border-radius: 10px; background: var(--sunk); color: var(--accent); cursor: pointer; white-space: nowrap; }
.aios label.button:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }

/* Inside an app the screen is the app's: with a pointer the dock lies below the bottom edge and comes up
   when the pointer meets that edge, or when the keyboard reaches one of its icons. It leaves a moment after
   the pointer has left it. Where there is no pointer to meet an edge (a phone), the dock stays. */
.edge { display: none; }
@media (hover: hover) {
  .aios.away { grid-template-rows: minmax(0, 1fr); position: relative; overflow: hidden; }
  .away .edge { display: block; position: absolute; inset: auto 0 0; height: 5px; z-index: 3; }
  .away .dock { position: absolute; inset: auto 0 0; transform: translateY(100%); }
  .away .edge:hover + .dock, .away .dock:hover, .away .dock:focus-within { transform: none; }
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .away .dock { transition: transform 300ms cubic-bezier(0.32, 0.72, 0, 1) 450ms; }
  .away .edge:hover + .dock, .away .dock:hover, .away .dock:focus-within { transition: transform 260ms cubic-bezier(0.16, 1, 0.3, 1); }
}
`;
