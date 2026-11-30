// <ui-group heading foot>: rows that belong together, in one box, as in the settings of a Mac or a phone.
// <ui-row label detail>: one row: what it is about at the left (slot "lead": an icon before it), its control
// at the right. "wide": the content takes the whole width. "href": the row leads somewhere. "press": the
// row is pressed like a button (it fires "click").
// <ui-fold label detail open>: a row that opens to show what belongs to it.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { control } from "./tokens.js";

const arrow = html`<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;
const rowStyles = css`
  .in { display: flex; align-items: center; gap: 12px; min-height: var(--ui-row); padding: 6px var(--ui-pad); width: 100%; font: inherit; color: inherit;
    text-decoration: none; text-align: left; border: 0; background: transparent; }
  a.in, button.in { cursor: pointer; }
  .what { flex: 1 1 90px; min-width: 0; display: grid; gap: 1px; }
  small { font-size: var(--ui-small); color: var(--ui-muted); overflow-wrap: anywhere; }
  .arrow { width: 14px; height: 14px; flex-shrink: 0; fill: none; stroke: var(--ui-muted); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  @media (hover: hover) { a.in:hover, button.in:hover { background: var(--ui-control); } }
  :focus-visible { outline-offset: -3px; }`;
const what = (label, detail) => (label || detail ? html`<div class="what"><span>${label}</span>${detail ? html`<small>${detail}</small>` : nothing}</div>` : nothing);

export class UiGroup extends LitElement {
  static properties = { heading: {}, foot: {} };
  static styles = [control, css`
    :host { display: block; }
    h2 { margin: 0 0 6px; padding: 0 var(--ui-pad); font: 600 var(--ui-size)/1.3 var(--ui-font); color: var(--ui-ink); }
    .box { border-radius: var(--ui-box); background: var(--ui-group); box-shadow: 0 0 0 0.5px var(--ui-line); overflow: hidden; }
    p { margin: 6px 0 0; padding: 0 var(--ui-pad); font-size: var(--ui-small); color: var(--ui-muted); }
    /* On a touch screen a heading is the small capital line over a list. */
    @media (pointer: coarse) { h2 { font-weight: 400; font-size: var(--ui-small); text-transform: uppercase; letter-spacing: 0.03em; color: var(--ui-muted); } }`];

  render() {
    return html`${this.heading ? html`<h2>${this.heading}</h2>` : nothing}<div class="box" role="group" aria-label=${this.heading || nothing}><slot></slot></div>
      ${this.foot ? html`<p>${this.foot}</p>` : html`<slot name="foot"></slot>`}`;
  }
}

export class UiRow extends LitElement {
  static properties = { label: {}, detail: {}, href: {}, wide: { type: Boolean, reflect: true }, press: { type: Boolean, reflect: true } };
  static styles = [control, rowStyles, css`
    :host { display: block; }
    :host(:not(:first-child)) { box-shadow: inset 0 0.5px 0 var(--ui-line); }
    .control { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; min-width: 0; flex: 0 1 auto; margin-left: auto; }
    :host([wide]) .in { display: grid; gap: 10px; align-items: stretch; }
    :host([wide]) .control { display: block; margin-left: 0; }`];

  render() {
    const inside = html`<slot name="lead"></slot>${what(this.label, this.detail)}<div class="control"><slot></slot></div>`;
    if (this.href) return html`<a class="in" href=${this.href} draggable="false">${inside}${arrow}</a>`;
    return this.press ? html`<button class="in" type="button">${inside}</button>` : html`<div class="in">${inside}</div>`;
  }
}

export class UiFold extends LitElement {
  static properties = { label: {}, detail: {}, open: { type: Boolean, reflect: true } };
  static styles = [control, rowStyles, css`
    :host { display: block; }
    :host(:not(:first-child)) { box-shadow: inset 0 0.5px 0 var(--ui-line); }
    :host([open]) .arrow { rotate: 90deg; }
    .more { box-shadow: inset 0 0.5px 0 var(--ui-line); }
    @media (prefers-reduced-motion: no-preference) { .arrow { transition: rotate 180ms cubic-bezier(0.2, 0.9, 0.3, 1); } }`];

  render() {
    return html`<button class="in" type="button" aria-expanded=${this.open ? "true" : "false"} @click=${() => { this.open = !this.open; }}>
      <slot name="lead"></slot>${what(this.label, this.detail)}${arrow}</button>${this.open ? html`<div class="more"><slot></slot></div>` : nothing}`;
  }
}

for (const [name, widget] of [["ui-group", UiGroup], ["ui-row", UiRow], ["ui-fold", UiFold]]) if (!customElements.get(name)) customElements.define(name, widget);
