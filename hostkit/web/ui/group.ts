// <ui-group heading foot>: rows that belong together, in one box, as in the settings of a Mac or a phone.
// <ui-row label detail>: one row: what it is about at the left (with a slot "lead" for an icon before it),
// its control at the right. A row whose content needs the whole width takes the attribute "wide".
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { control } from "./tokens.js";

export class UiGroup extends LitElement {
  static override properties = { heading: {}, foot: {} };
  declare heading: string;
  declare foot: string;
  static override styles = [control, css`
    :host { display: block; }
    h2 { margin: 0 0 6px; padding: 0 var(--ui-pad); font: 600 var(--ui-size)/1.3 var(--ui-font); color: var(--ui-ink); }
    .box { border-radius: var(--ui-box); background: var(--ui-group); box-shadow: 0 0 0 0.5px var(--ui-line); overflow: hidden; }
    p { margin: 6px 0 0; padding: 0 var(--ui-pad); font-size: var(--ui-small); color: var(--ui-muted); }
    /* On a touch screen a heading is the small capital line over a list. */
    @media (pointer: coarse) { h2 { font-weight: 400; font-size: var(--ui-small); text-transform: uppercase; letter-spacing: 0.03em; color: var(--ui-muted); } }`];

  protected override render() {
    return html`${this.heading ? html`<h2>${this.heading}</h2>` : nothing}<div class="box" role="group" aria-label=${this.heading || nothing}><slot></slot></div>
      ${this.foot ? html`<p>${this.foot}</p>` : html`<slot name="foot"></slot>`}`;
  }
}

export class UiRow extends LitElement {
  static override properties = { label: {}, detail: {}, wide: { type: Boolean, reflect: true } };
  declare label: string;
  declare detail: string;
  declare wide: boolean;
  static override styles = [control, css`
    :host { display: flex; align-items: center; gap: 12px; min-height: var(--ui-row); padding: 6px var(--ui-pad); }
    :host(:not(:first-child)) { box-shadow: inset 0 0.5px 0 var(--ui-line); }
    .what { flex: 1 1 90px; min-width: 0; display: grid; gap: 1px; }
    small { font-size: var(--ui-small); color: var(--ui-muted); overflow-wrap: anywhere; }
    .control { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; min-width: 0; flex: 0 1 auto; }
    :host([wide]) { display: grid; gap: 10px; align-items: stretch; }
    :host([wide]) .control { justify-content: stretch; display: block; }`];

  protected override render() {
    const what = this.label || this.detail ? html`<div class="what"><span>${this.label}</span>${this.detail ? html`<small>${this.detail}</small>` : nothing}</div>` : nothing;
    return html`<slot name="lead"></slot>${what}<div class="control"><slot></slot></div>`;
  }
}

if (!customElements.get("ui-group")) customElements.define("ui-group", UiGroup);
if (!customElements.get("ui-row")) customElements.define("ui-row", UiRow);
