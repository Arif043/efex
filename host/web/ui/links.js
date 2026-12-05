// Links to notes of the knowledge base, [[Title]], marked wherever text is written or shown, in every app alike.
// The look is the design system's: the tokens --ui-link (the words) and --ui-link-ground (what lies under them),
// set in tokens.js; an app changes them only by its accent.
//
// A text field cannot colour part of its own words. So a layer lies behind it (linkLayer) that holds the same text
// in the same type and draws a ground under each link; the field above stays as it is, with its caret and its
// selection. The layer follows the field when it scrolls (follow). Text that is only shown takes marked(text).
import { css, html, render } from "../kit/vendor/lit.js";

export const LINK = /\[\[[^\[\]\n]+\]\]/g;

// The link to a note, as it is written.
export const linked = (title) => `[[${title}]]`;

// The text with every link in a <mark class="ui-link">, for a page that shows it.
export function marked(text) {
  const parts = [];
  let at = 0;
  for (const found of String(text ?? "").matchAll(LINK)) {
    parts.push(text.slice(at, found.index), html`<mark class="ui-link">${found[0]}</mark>`);
    at = found.index + found[0].length;
  }
  parts.push(String(text ?? "").slice(at));
  return parts;
}

// The layer behind a field: the same text, its words unseen, a ground under each link. The last line break needs a
// character after it, or the layer would be a line shorter than the field.
export const linkLayer = (text) => html`<span class="ui-links" aria-hidden="true"><span>${marked(text)}&#8203;</span></span>`;

// The layer for a field whose value is not drawn by a template: empty, refresh draws it.
export const looseLayer = () => html`<span class="ui-links" aria-hidden="true"><span></span></span>`;

// For a field whose value is not drawn by a template, e.g. one a page empties itself: draws its layer again from
// what stands in it now, and keeps it where the field is scrolled to.
export function refresh(field) {
  const layer = field?.parentElement?.querySelector(":scope > .ui-links > span");
  if (layer) render([marked(field.value), "\u200b"], layer);
  follow(field);
}

// Keeps the layer where the field is scrolled to. Called on the field's "scroll" (and after typing).
export function follow(field) {
  const layer = field?.parentElement?.querySelector(":scope > .ui-links");
  if (layer) { layer.scrollTop = field.scrollTop; layer.scrollLeft = field.scrollLeft; }
}

// How a link looks, shown or behind a field. A ring of the same ground widens it without moving a letter.
export const linkStyles = css`
/* Where the tokens are not set (a page of its own look, as the chat), the accent of the design system stands in. */
mark.ui-link { --ground: var(--ui-link-ground, color-mix(in srgb, var(--ui-accent, #0a64d6) 22%, transparent));
  color: var(--ui-link, var(--ui-accent, light-dark(#0a64d6, #3b8ef5))); background: var(--ground); border-radius: 4px; box-shadow: 0 0 0 2px var(--ground); }
.ui-links mark.ui-link { color: transparent; }
/* The field and its layer share one place; the layer lies under it and never takes the pointer. */
.ui-linked { position: relative; display: grid; min-width: 0; }
.ui-links { position: absolute; inset: 0; overflow: hidden; pointer-events: none; color: transparent; white-space: pre-wrap; overflow-wrap: break-word; word-break: normal; }
.ui-linked > :is(textarea, input) { position: relative; background: transparent; }
/* Behind one line: the text on one line, as high in the field as the field puts it. */
.ui-links:has(+ input), .ui-links.line { white-space: pre; display: grid; align-content: center; grid-auto-columns: max-content; }
`;
