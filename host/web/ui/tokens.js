// The design system every app and the workspace share: its colours, sizes and type, as variables. An app
// puts `tokens` into the styles of its root element; every widget inside reads them. An app's own is its
// accent only: it sets --ui-accent (links, marks, what is chosen) and --ui-fill (the same hue where white words
// stand on it, dark enough for them to be read).
//
// One system, two densities: with a pointer the compact controls of a desk (macOS), on a touch screen the
// larger ones of a phone (iOS). Colours are written with light-dark(), so they follow the scheme in force.
import { css } from "../kit/vendor/lit.js";

export const tokens = css`
:host {
  --ui-accent: light-dark(#0a64d6, #3b8ef5); --ui-fill: light-dark(#0a64d6, #1f6fe0); --ui-on-accent: #ffffff;
  --ui-ink: light-dark(#1d1d1f, #f5f5f7); --ui-muted: light-dark(rgb(60 60 67 / 0.7), rgb(235 235 245 / 0.64));
  --ui-ground: light-dark(#f2f2f7, #161618); --ui-group: light-dark(#ffffff, #242426);
  --ui-line: light-dark(rgb(60 60 67 / 0.14), rgb(255 255 255 / 0.11));
  --ui-control: light-dark(rgb(118 118 128 / 0.14), rgb(118 118 128 / 0.32));
  --ui-raised: light-dark(#ffffff, #5c5c63); --ui-knob: light-dark(#ffffff, #dcdce0);
  /* A link to a note, [[Title]], wherever it is written or shown (links.js): the accent, on a ground of it. */
  --ui-link: var(--ui-accent); --ui-link-ground: color-mix(in srgb, var(--ui-accent) 22%, transparent);
  --ui-bad: light-dark(#c9001a, #ff6b61); --ui-warn: light-dark(#a04a00, #ffb057); --ui-ok: light-dark(#1a7431, #4cd964);
  /* The colours of a drawing (charts.js): five series and the rest, and a day the darker the more happened on it. They were
     checked for eyes that see colours differently, on the ground of a card by day and by night. */
  --ui-series-1: light-dark(#257de0, #338ced); --ui-series-2: light-dark(#f47230, #e76624); --ui-series-3: light-dark(#00b894, #00a888); --ui-series-4: light-dark(#f2a600, #d28e05);
  --ui-series-5: light-dark(#ee7fac, #e24d8b); --ui-series-rest: #8e8e93; --ui-day-1: light-dark(#84b9f3, #1757ac); --ui-day-2: light-dark(#257de0, #338ced); --ui-day-3: light-dark(#0f4a96, #9dc8f7);
  --ui-lift: 0 0 0 0.5px rgb(0 0 0 / 0.12), 0 1px 2px rgb(0 0 0 / 0.16);
  /* What lies over or beside a page and lets it shine through: a sidebar, a tab bar, something that floats. */
  --ui-material: light-dark(rgb(249 249 249 / 0.78), rgb(30 30 30 / 0.72)); --ui-blur: blur(20px);
  --ui-float: 0 12px 40px light-dark(rgb(0 0 0 / 0.16), rgb(0 0 0 / 0.6));
  --ui-font: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", Roboto, sans-serif;
  --ui-size: 13px; --ui-small: 11px; --ui-row: 40px; --ui-height: 26px; --ui-radius: 7px; --ui-box: 10px; --ui-pad: 12px;
  --ui-knob-size: 18px; --ui-track: 4px; --ui-switch: 36px;
}
@media (pointer: coarse) {
  :host { --ui-size: 17px; --ui-small: 13px; --ui-row: 50px; --ui-height: 38px; --ui-radius: 11px; --ui-box: 13px; --ui-pad: 16px;
    --ui-knob-size: 28px; --ui-track: 5px; --ui-switch: 51px; }
}
/* Nothing shows a bar to scroll by: what scrolls is moved by the wheel, the finger or the keys. */
:host, * { scrollbar-width: none; }
:host::-webkit-scrollbar, ::-webkit-scrollbar { display: none; }
`;

// What every widget starts from: the type of the system, and a ring that shows where the keyboard is.
export const control = css`
:host { font: var(--ui-size)/1.3 var(--ui-font); color: var(--ui-ink); -webkit-font-smoothing: antialiased; }
:host([hidden]) { display: none; }
*, *::before { box-sizing: border-box; }
:focus-visible { outline: 3px solid color-mix(in srgb, var(--ui-accent) 55%, transparent); outline-offset: 1px; }
/* Nothing shows a bar to scroll by: what scrolls is moved by the wheel, the finger or the keys. */
:host, * { scrollbar-width: none; }
:host::-webkit-scrollbar, ::-webkit-scrollbar { display: none; }
`;

// An icon inside a widget: drawn as a line in the colour of the words around it.
export const lineIcon = css`
svg { width: 1.15em; height: 1.15em; flex-shrink: 0; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
`;

// Tells whoever holds the widget what was chosen, as a native control would.
export const told = (element, name) => element.dispatchEvent(new Event(name, { bubbles: true, composed: true }));

// Follows an address of the app as a link does: with the key for a new tab, in one. Else a page that routes itself
// (the workspace, web/static/js/router.js) is asked first with "ui-open" on window, detail { href, back }, and takes
// the address in the page by cancelling it; otherwise the address is loaded. back: the address is the way back.
export function followed(href, event, back = false) {
  if (event?.metaKey || event?.ctrlKey) return void window.open(href, "_blank", "noopener");
  const to = new URL(href, location.href).href;
  if (window.dispatchEvent(new CustomEvent("ui-open", { detail: { href: to, back }, cancelable: true }))) location.assign(to);
}
