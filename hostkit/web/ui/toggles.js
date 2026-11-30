// <ui-toggles .options=${[[value, text]]} .values=${[…]} label>: any number of a few, each pressed on or off,
// e.g. the days of a week. Fires "change".
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

export class UiToggles extends LitElement {
  static properties = { values: { attribute: false }, options: { attribute: false }, label: {} };
  static styles = [control, css`
    :host { display: inline-flex; }
    div { display: flex; flex-wrap: wrap; gap: 4px; }
    button { font: inherit; color: var(--ui-muted); border: 0; background: var(--ui-control); cursor: pointer; min-height: var(--ui-height); min-width: calc(var(--ui-height) * 1.4);
      padding: 0 8px; border-radius: var(--ui-radius); }
    button[aria-pressed="true"] { background: var(--ui-accent); color: var(--ui-on-accent); font-weight: 500; }
    @media (prefers-reduced-motion: no-preference) { button { transition: background-color 160ms, color 160ms, transform 120ms; } button:active { transform: scale(0.94); } }`];

  constructor() {
    super();
    Object.assign(this, { options: [], values: [], label: "" });
  }

  flip(value) {
    this.values = this.values.includes(value) ? this.values.filter((other) => other !== value) : this.options.map(([name]) => name).filter((name) => name === value || this.values.includes(name));
    told(this, "change");
  }

  render() {
    return html`<div role="group" aria-label=${this.label}>${this.options.map(([value, text]) =>
      html`<button type="button" aria-pressed=${this.values.includes(value) ? "true" : "false"} @click=${() => this.flip(value)}>${text}</button>`)}</div>`;
  }
}

if (!customElements.get("ui-toggles")) customElements.define("ui-toggles", UiToggles);
