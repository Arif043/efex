// <ui-select .options=${[[value, text]]} value label>: one of several, as a pop-up button. The menu is the
// system's own, so it behaves as people know it; the button around it is drawn here. Fires "change".
// A pop-up button always shows one choice: a value that is none of the options becomes the first one, so what the
// button shows is what it holds.
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

export class UiSelect extends LitElement {
  static properties = { value: {}, options: { attribute: false }, label: {}, disabled: { type: Boolean } };
  static styles = [control, css`
    :host { display: inline-flex; position: relative; min-width: 0; }
    select { font: inherit; color: inherit; appearance: none; -webkit-appearance: none; border: 0; cursor: pointer; min-width: 0; max-width: 100%;
      min-height: var(--ui-height); padding: 0 calc(var(--ui-height) + 2px) 0 10px; border-radius: var(--ui-radius); background: var(--ui-raised); box-shadow: var(--ui-lift); text-overflow: ellipsis; }
    /* The two arrows of a pop-up button, on the accent. */
    i { position: absolute; right: 3px; top: 50%; translate: 0 -50%; width: calc(var(--ui-height) - 6px); aspect-ratio: 1; border-radius: calc(var(--ui-radius) - 2px);
      background: var(--ui-fill); color: var(--ui-on-accent); display: grid; place-items: center; pointer-events: none; }
    svg { width: 62%; height: 62%; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
    /* On a touch screen the button is a quiet field with one plain arrow. */
    @media (pointer: coarse) { select { background: var(--ui-control); box-shadow: none; } i { background: none; color: var(--ui-muted); } }
    select:disabled { opacity: 0.45; cursor: default; }`];

  constructor() {
    super();
    Object.assign(this, { options: [], value: "", label: "" });
  }

  willUpdate() {
    const values = this.options.map(([value]) => String(value));
    if (values.length && !values.includes(String(this.value ?? ""))) this.value = this.options[0][0];
  }

  chosen(event) {
    event.stopPropagation();  // the element itself says it, with its value already set
    this.value = event.target.value;
    told(this, "change");
  }

  render() {
    return html`<select aria-label=${this.label} ?disabled=${this.disabled} @change=${this.chosen}>
      ${this.options.map(([value, text]) => html`<option value=${value} ?selected=${String(value) === String(this.value)}>${text}</option>`)}</select>
      <i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 9.5l4-4 4 4M8 14.5l4 4 4-4"/></svg></i>`;
  }
}

if (!customElements.get("ui-select")) customElements.define("ui-select", UiSelect);
