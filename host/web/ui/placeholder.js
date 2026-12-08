// <ui-placeholder rows lines avatar box label>: what is still coming, as an iPhone shows it: grey bars where its
// words will stand, so the page keeps its shape and nothing jumps when they come. A light goes over the bars while
// they wait (not where the reader wants no motion). "lines": the lines of words of one thing (2), the last one
// shorter. "rows": how many things stand under one another, as rows of a list (1). "avatar": a round picture
// before each. "box": one block instead, where a picture will stand, --ui-placeholder-width (220px) wide, of the
// ratio --ui-placeholder-ratio (4 / 3). "label" says to a screen reader what is coming ("Loading"); without it the
// placeholder is silent and words beside it speak.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { control } from "./tokens.js";

// How wide the lines of a thing are, one after the other, so they look like words and not like a table.
const WIDTHS = [96, 100, 88, 92, 80];

export class UiPlaceholder extends LitElement {
  static properties = { rows: { type: Number }, lines: { type: Number }, avatar: { type: Boolean }, box: { type: Boolean }, label: {} };
  static styles = [control, css`
    :host { display: block; --bar: light-dark(rgb(118 118 128 / 0.14), rgb(255 255 255 / 0.1)); }
    :host([box]) { display: inline-block; }
    .row { display: flex; align-items: center; gap: 12px; padding: 8px 0; }
    .lines { flex: 1; min-width: 0; display: grid; gap: 8px; }
    i { display: block; height: 0.8em; border-radius: 0.4em; background: var(--bar); }
    .avatar { flex-shrink: 0; width: 36px; height: 36px; border-radius: 50%; }
    .block { width: var(--ui-placeholder-width, 220px); max-width: 100%; height: auto; aspect-ratio: var(--ui-placeholder-ratio, 4 / 3); border-radius: var(--ui-box); }
    @media (prefers-reduced-motion: no-preference) {
      i { background: linear-gradient(100deg, var(--bar) 40%, light-dark(rgb(255 255 255 / 0.55), rgb(255 255 255 / 0.16)) 50%, var(--bar) 60%) var(--bar);
        background-size: 300% 100%; background-attachment: fixed; animation: light 1.6s linear infinite; }
      @keyframes light { from { background-position: 100% 0; } to { background-position: 0 0; } }
    }`];

  constructor() {
    super();
    Object.assign(this, { rows: 1, lines: 2, label: "" });
  }

  row(at) {
    const count = Math.max(1, this.lines);
    return html`<div class="row">${this.avatar ? html`<i class="avatar"></i>` : nothing}<div class="lines">
      ${Array.from({ length: count }, (_, n) => html`<i style=${`width: ${count > 1 && n === count - 1 ? 55 : WIDTHS[(at + n) % WIDTHS.length]}%`}></i>`)}</div></div>`;
  }

  render() {
    const label = this.label;
    return html`<div role=${label ? "status" : nothing} aria-busy="true" aria-label=${label || nothing} aria-hidden=${label ? nothing : "true"}>
      ${this.box ? html`<i class="block"></i>` : Array.from({ length: Math.max(1, this.rows) }, (_, at) => this.row(at))}</div>`;
  }
}

if (!customElements.get("ui-placeholder")) customElements.define("ui-placeholder", UiPlaceholder);
