// <ui-list-detail open fill>: a list and, beside it, what is open of it, as the two columns of an iPad. The slot
// "list" takes the list; what the element holds besides is the detail.
//
// It follows its own width, not the window's: narrower than 680px it shows one column, and says so with the
// attribute "narrow" (for the styles of whoever holds it). Then "open" decides which: the detail when something is
// open, otherwise the list. The detail brings its own way back to the list.
//
// Without "fill" the two stand in the page and the page scrolls; the list stays at the top while the detail
// scrolls past. "fill": the element takes the height of its place and each column scrolls itself, with a line
// between, as an inbox does; what stands in a column takes its whole height, so it may scroll a part of itself.
// The width of the list: --ui-list-width (minmax(220px, 260px)).
import { LitElement, css, html } from "../kit/vendor/lit.js";

const NARROW = 680;

export class UiListDetail extends LitElement {
  static properties = { open: { type: Boolean, reflect: true }, fill: { type: Boolean, reflect: true }, narrow: { type: Boolean, reflect: true } };
  static styles = css`
    :host { display: block; min-width: 0; }
    .two { display: grid; grid-template-columns: var(--ui-list-width, minmax(220px, 260px)) minmax(0, 1fr); gap: var(--ui-list-gap, 32px); align-items: start; }
    .list { position: sticky; top: 0; min-width: 0; }
    .detail { min-width: 0; }
    :host([narrow]) .two { grid-template-columns: minmax(0, 1fr); }
    :host([narrow]) .list { position: static; }
    :host([narrow][open]) .list, :host([narrow]:not([open])) .detail { display: none; }

    :host([fill]) { height: 100%; min-height: 0; }
    :host([fill]) .two { height: 100%; gap: 0; align-items: stretch; grid-template-rows: minmax(0, 1fr); }
    :host([fill]) .list, :host([fill]) .detail { position: static; min-height: 0; overflow: auto; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
    :host([fill]:not([narrow])) .list { box-shadow: inset -0.5px 0 0 var(--ui-line); }`;

  connectedCallback() {
    super.connectedCallback();
    this.watch = new ResizeObserver(([entry]) => {
      const narrow = entry.contentRect.width < NARROW;
      if (narrow !== this.narrow) this.narrow = narrow;
    });
    this.watch.observe(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.watch?.disconnect();
  }

  render() {
    return html`<div class="two"><div class="list"><slot name="list"></slot></div><div class="detail"><slot></slot></div></div>`;
  }
}

if (!customElements.get("ui-list-detail")) customElements.define("ui-list-detail", UiListDetail);
