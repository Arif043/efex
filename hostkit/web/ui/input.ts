// <ui-input value placeholder label type>: one line of text. Fires "input" and "change"; Enter fires "enter".
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

export class UiInput extends LitElement {
  static override properties = { value: {}, placeholder: {}, label: {}, type: {}, disabled: { type: Boolean } };
  declare value: string;
  declare placeholder: string;
  declare label: string;
  declare type: string;
  declare disabled: boolean;
  static override styles = [control, css`
    :host { display: inline-flex; min-width: 0; }
    input { font: inherit; color: inherit; width: 100%; min-width: 0; min-height: var(--ui-height); padding: 0 8px; border: 0; border-radius: calc(var(--ui-radius) - 1px);
      background: light-dark(#ffffff, rgb(255 255 255 / 0.07)); box-shadow: inset 0 0 0 0.5px light-dark(rgb(0 0 0 / 0.22), rgb(255 255 255 / 0.2)), inset 0 1px 1px rgb(0 0 0 / 0.05); }
    input::placeholder { color: var(--ui-muted); opacity: 1; }
    @media (pointer: coarse) { input { background: var(--ui-control); box-shadow: none; padding: 0 12px; } }
    input:disabled { opacity: 0.45; }`];

  constructor() {
    super();
    Object.assign(this, { value: "", placeholder: "", label: "", type: "text" });
  }

  private typed(event: Event): void {
    event.stopPropagation();  // the element itself says it, with its value already set
    this.value = (event.target as HTMLInputElement).value;
    told(this, event.type);
  }

  protected override render() {
    return html`<input type=${this.type} aria-label=${this.label} placeholder=${this.placeholder} .value=${this.value} ?disabled=${this.disabled}
      @input=${this.typed} @change=${this.typed} @keydown=${(event: KeyboardEvent) => { if (event.key === "Enter") told(this, "enter"); }}>`;
  }
}

if (!customElements.get("ui-input")) customElements.define("ui-input", UiInput);
