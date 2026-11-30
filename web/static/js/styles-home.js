// The look of the app menu: tiles in four columns on a phone, more as the window grows. The wallpaper lies
// behind it; the colour of the names comes from the workspace, which knows what reads on the wallpaper.
import { css } from "../kit/vendor/lit.js";

export const homeStyles = css`
:host { max-width: 760px; gap: 30px; }
.tiles { list-style: none; padding: 0; margin: 0 auto; width: 100%; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 26px 6px; }
.tile { display: grid; justify-items: center; gap: 7px; color: var(--ink); text-decoration: none; border-radius: 18px; padding: 2px; cursor: pointer;
  -webkit-touch-callout: none; }  /* a long touch opens the menu of the workspace, not the browser's */
.tile-icon { position: relative; }
.tile-name { font-size: 0.75rem; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.badge { position: absolute; top: -6px; right: -8px; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 11px; background: var(--badge); color: #fff; font-style: normal; font-size: 0.8rem; font-weight: 600; display: grid; place-items: center; box-shadow: 0 1px 3px rgb(0 0 0 / 0.25); }
.hint { display: grid; gap: 10px; justify-items: start; padding: 16px; background: var(--material); border-radius: var(--radius); color: var(--muted); text-shadow: none; }
@media (min-width: 720px) {
  :host { gap: 40px; }
  .tiles { grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 34px 12px; }
  .tile-name { font-size: 0.82rem; }
}
@media (hover: hover) { .tile:hover .app-icon { filter: brightness(1.06); } }
@media (prefers-reduced-motion: no-preference) { .tile:active .app-icon { transform: scale(0.94); } }
`;
