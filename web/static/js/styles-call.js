// How a call looks: the screen of a phone that rings. It lies over everything of the workspace, dark in
// either scheme, as a call does on a phone.
import { css } from "../kit/vendor/lit.js";

export const callStyles = css`
:host { display: contents; }
*, *::before { box-sizing: border-box; }
.call { position: fixed; inset: 0; z-index: 50; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; justify-items: center; gap: 24px;
  padding: max(56px, env(safe-area-inset-top)) 24px max(48px, env(safe-area-inset-bottom)); color: #ffffff; text-align: center;
  background: radial-gradient(120% 80% at 50% 0%, #2b3f6b 0%, #131a2c 55%, #06080f 100%);
  font: 16px/1.4 -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", Roboto, sans-serif; -webkit-font-smoothing: antialiased;
  user-select: none; -webkit-user-select: none; }
.who { display: grid; justify-items: center; gap: 6px; }
.who small { font-size: 0.95rem; color: rgb(255 255 255 / 0.7); font-variant-numeric: tabular-nums; }
.who h2 { margin: 0; font-size: 2rem; font-weight: 600; letter-spacing: -0.01em; }
.who p { margin: 6px 0 0; max-width: 34ch; font-size: 1.06rem; color: rgb(255 255 255 / 0.88); overflow-wrap: anywhere; text-wrap: balance; }
.face { position: relative; align-self: center; width: 132px; aspect-ratio: 1; border-radius: 50%; }
.face img { width: 100%; height: 100%; border-radius: 50%; display: block; pointer-events: none; }
.face::before, .face::after { content: ""; position: absolute; inset: 0; border-radius: 50%; box-shadow: 0 0 0 2px rgb(255 255 255 / 0.35); opacity: 0; }
.said { align-self: stretch; justify-self: center; width: min(560px, 100%); overflow-y: auto; display: grid; gap: 10px; align-content: start;
  text-align: left; font-size: 1.04rem; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
.line { max-width: 86%; padding: 12px 16px; border-radius: 18px; background: rgb(255 255 255 / 0.12); }
.said small { justify-self: center; color: rgb(255 255 255 / 0.7); font-size: 0.85rem; text-align: center; }
.line.user { justify-self: end; background: #2a6fd6; }
.line p, .line ul, .line ol { margin: 0 0 0.6em; }
.line ul, .line ol { padding-left: 1.2em; }
.line :last-child { margin-bottom: 0; }
.keys { display: flex; justify-content: center; gap: clamp(56px, 22vw, 120px); }
.keys label { display: grid; justify-items: center; gap: 8px; font-size: 0.85rem; color: rgb(255 255 255 / 0.85); cursor: pointer; }
button { display: grid; place-items: center; width: 72px; aspect-ratio: 1; padding: 0; border: 0; border-radius: 50%; color: #ffffff; cursor: pointer; font: inherit; }
button.take { background: #2fb856; }
button.leave { background: #e5352b; }
button.leave svg { rotate: 135deg; }
button.write, button.mic { background: rgb(255 255 255 / 0.18); }
button.mic.listening { background: #ffffff; color: #111111; }
button.mic:is(.working, .thinking, .connecting, .closed) { opacity: 0.45; pointer-events: none; }
button.mic.muted { background: #ffffff; color: #c9001a; }
.keys.three { gap: clamp(28px, 10vw, 64px); }
button:focus-visible { outline: 3px solid rgb(255 255 255 / 0.7); outline-offset: 3px; }
svg { width: 30px; height: 30px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
@media (hover: hover) { button:hover { filter: brightness(1.1); } }
@media (prefers-reduced-motion: no-preference) {
  .call { animation: arrive 320ms cubic-bezier(0.16, 1, 0.3, 1); }
  @keyframes arrive { from { opacity: 0; transform: translateY(24px); } }
  .ringing .face::before, .ringing .face::after { animation: wave 2.2s ease-out infinite; }
  .ringing .face::after { animation-delay: 1.1s; }
  @keyframes wave { from { opacity: 0.9; transform: scale(1); } to { opacity: 0; transform: scale(1.7); } }
  .ringing button.take { animation: nudge 1.5s ease-in-out infinite; }
  button.mic.listening { animation: wave-in 1.4s ease-in-out infinite; }
  @keyframes wave-in { 50% { box-shadow: 0 0 0 12px rgb(255 255 255 / 0.18); } }
  @keyframes nudge { 0%, 60%, 100% { transform: translateY(0); } 30% { transform: translateY(-6px); } }
  button { transition: transform 140ms, filter 140ms; }
  button:active { transform: scale(0.93); }
}
`;
