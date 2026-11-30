// <ui-switch checked label>: on or off, at once. Fires "change".
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

export class UiSwitch extends LitElement {
  static properties = { checked: { type: Boolean, reflect: true }, label: {}, disabled: { type: Boolean } };
  static styles = [control, css`
    :host { display: inline-flex; }
    button { width: var(--ui-switch); height: calc(var(--ui-switch) * 0.6); padding: 2px; border: 0; border-radius: 999px; background: var(--ui-control); cursor: pointer; display: flex; }
    i { height: 100%; aspect-ratio: 1; border-radius: 50%; background: #ffffff; box-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.1), 0 1px 3px rgb(0 0 0 / 0.3); }
    button[aria-checked="true"] { background: var(--ui-accent); }
    button[aria-checked="true"] i { translate: calc(var(--ui-switch) * 0.4) 0; }
    button:disabled { opacity: 0.45; cursor: default; }
    @media (prefers-reduced-motion: no-preference) { button { transition: background-color 180ms; } i { transition: translate 200ms cubic-bezier(0.3, 1.3, 0.5, 1); } }`];

  flip() {
    this.checked = !this.checked;
    told(this, "change");
  }

  render() {
    return html`<button role="switch" aria-checked=${this.checked ? "true" : "false"} aria-label=${this.label || ""} ?disabled=${this.disabled} @click=${this.flip}><i></i></button>`;
  }
}

if (!customElements.get("ui-switch")) customElements.define("ui-switch", UiSwitch);
