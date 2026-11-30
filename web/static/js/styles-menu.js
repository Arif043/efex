// The look of the menu a tile of an app opens.
import { css } from "../kit/vendor/lit.js";

export const menuStyles = css`
.menu-back { position: fixed; inset: 0; z-index: 5; }
.menu { position: fixed; min-width: 210px; display: grid; padding: 5px; border-radius: 13px; border: 0.5px solid var(--glass-edge);
  background: color-mix(in srgb, var(--panel) 86%, transparent); backdrop-filter: blur(28px) saturate(1.8); -webkit-backdrop-filter: blur(28px) saturate(1.8);
  box-shadow: 0 14px 40px rgb(0 0 0 / 0.24), 0 1px 3px rgb(0 0 0 / 0.12); }
.menu button { font: inherit; color: var(--ink); text-align: left; border: 0; background: none; padding: 9px 12px; border-radius: 8px; cursor: pointer; min-height: 40px; }
.menu button.bad { color: var(--bad); }
.menu button:hover, .menu button:focus-visible { background: var(--accent); color: var(--accent-ink); outline: none; }
.menu button.bad:hover, .menu button.bad:focus-visible { background: var(--bad); color: #fff; }
.tile { -webkit-touch-callout: none; }  /* a long touch opens the menu of the workspace, not the browser's */
@media (prefers-reduced-motion: no-preference) {
  .menu { animation: menu-in 140ms cubic-bezier(0.16, 1, 0.3, 1); transform-origin: top left; }
  @keyframes menu-in { from { opacity: 0; transform: scale(0.94); } }
}`;
