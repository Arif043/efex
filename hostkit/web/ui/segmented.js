// <ui-segmented .options=${[[value, text]]} value label>: one of a few, all in sight. Fires "change".
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

export class UiSegmented extends LitElement {
  static properties = { value: {}, options: { attribute: false }, label: {} };
  static styles = [control, css`
    :host { display: inline-flex; }
    div { display: flex; gap: 2px; padding: 2px; border-radius: var(--ui-radius); background: var(--ui-control); }
    button { font: inherit; color: var(--ui-muted); border: 0; background: transparent; cursor: pointer; min-height: calc(var(--ui-height) - 4px); padding: 0 12px; border-radius: calc(var(--ui-radius) - 2px); white-space: nowrap; }
    button[aria-checked="true"] { background: var(--ui-raised); color: var(--ui-ink); font-weight: 500; box-shadow: var(--ui-lift); }
    @media (hover: hover) { button:not([aria-checked="true"]):hover { color: var(--ui-ink); } }`];

  constructor() {
    super();
    Object.assign(this, { options: [], value: "", label: "" });
  }

  choose(value) {
    if (value === this.value) return;
    this.value = value;
    told(this, "change");
  }

  render() {
    return html`<div role="radiogroup" aria-label=${this.label}>${this.options.map(([value, text]) =>
      html`<button role="radio" aria-checked=${value === this.value ? "true" : "false"} @click=${() => this.choose(value)}>${text}</button>`)}</div>`;
  }
}

if (!customElements.get("ui-segmented")) customElements.define("ui-segmented", UiSegmented);
