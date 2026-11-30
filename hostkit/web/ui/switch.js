// <ui-switch checked label>: on or off, at once. The knob glides across with a small spring and stretches
// while it is held, so the change is seen, not only its result. Fires "change".
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

export class UiSwitch extends LitElement {
  static properties = { checked: { type: Boolean, reflect: true }, label: {}, disabled: { type: Boolean } };
  static styles = [control, css`
    :host { display: inline-flex; --knob: calc(var(--ui-switch) * 0.6 - 4px); }
    button { position: relative; width: var(--ui-switch); height: calc(var(--ui-switch) * 0.6); padding: 0; border: 0; border-radius: 999px; background: var(--ui-control); cursor: pointer; }
    /* The knob is held by its left edge when off and by its right edge when on, so stretching it never pushes it out. */
    i { position: absolute; top: 2px; left: 2px; width: var(--knob); height: var(--knob); border-radius: 999px; background: #ffffff;
      box-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.1), 0 1px 3px rgb(0 0 0 / 0.3); }
    button[aria-checked="true"] { background: var(--ui-accent); }
    button[aria-checked="true"] i { left: calc(100% - var(--knob) - 2px); }
    button:active:not(:disabled) i { width: calc(var(--knob) * 1.28); }
    button[aria-checked="true"]:active:not(:disabled) i { left: calc(100% - var(--knob) * 1.28 - 2px); }
    button:disabled { opacity: 0.45; cursor: default; }
    @media (prefers-reduced-motion: no-preference) {
      button { transition: background-color 240ms ease; }
      i { transition: left 320ms cubic-bezier(0.3, 1.35, 0.5, 1), width 180ms ease; }
    }`];

  constructor() {
    super();
    this.checked = false;  // off until someone says otherwise, so whoever reads it gets a yes or a no
  }

  flip() {
    this.checked = !this.checked;
    told(this, "change");
  }

  render() {
    return html`<button role="switch" aria-checked=${this.checked ? "true" : "false"} aria-label=${this.label || ""} ?disabled=${this.disabled} @click=${this.flip}><i></i></button>`;
  }
}

if (!customElements.get("ui-switch")) customElements.define("ui-switch", UiSwitch);
