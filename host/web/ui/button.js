// <ui-button kind="filled|quiet|bad">: a push button. Without a kind it is the raised button of a desk; "filled"
// is the one thing to do here, "quiet" stands back, "bad" removes something. "icon": it holds an icon alone and
// is round; then "label" says what it does. "pressed": it is on, as a button that shows or hides something.
// "popup" and "expanded": it opens a menu (aria-haspopup) and whether that is open, for a widget that holds it.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { control } from "./tokens.js";

export class UiButton extends LitElement {
  static properties = { kind: { reflect: true }, disabled: { type: Boolean, reflect: true }, type: {}, label: {}, icon: { type: Boolean, reflect: true }, pressed: { type: Boolean, reflect: true },
    popup: {}, expanded: { type: Boolean } };
  static styles = [control, css`
    :host { display: inline-flex; }
    button { font: inherit; font-weight: 500; color: inherit; border: 0; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      min-height: var(--ui-height); padding: 0 calc(var(--ui-pad) * 0.9); border-radius: var(--ui-radius); background: var(--ui-raised); box-shadow: var(--ui-lift); white-space: nowrap; width: 100%; }
    :host([kind="filled"]) button { background: var(--ui-fill); color: var(--ui-on-accent); box-shadow: none; }
    :host([kind="quiet"]) button { background: transparent; color: var(--ui-accent); box-shadow: none; }
    :host([kind="bad"]) button { background: transparent; color: var(--ui-bad); box-shadow: none; }
    :host([icon]) button { width: var(--ui-height); padding: 0; border-radius: 50%; }
    :host([icon]:not([kind])) button { background: var(--ui-control); box-shadow: none; color: var(--ui-accent); }
    :host([pressed]) button { background: var(--ui-fill); color: var(--ui-on-accent); box-shadow: none; }
    button:disabled { opacity: 0.45; cursor: default; }
    @media (hover: hover) { button:hover:not(:disabled) { filter: brightness(0.96); } :host(:is([kind="quiet"], [kind="bad"])) button:hover:not(:disabled) { background: var(--ui-control); } }
    @media (prefers-reduced-motion: no-preference) { button { transition: transform 120ms cubic-bezier(0.2, 0.9, 0.3, 1), filter 120ms; } button:active:not(:disabled) { transform: scale(0.97); } }`];

  // A click on a button that is disabled says nothing to whoever listens on the element.
  constructor() {
    super();
    this.addEventListener("click", (event) => { if (this.disabled) event.stopImmediatePropagation(); }, true);
  }

  render() {
    const pressed = this.pressed === undefined ? nothing : String(this.pressed);  // only a button that can stay pressed says whether it is
    return html`<button ?disabled=${this.disabled} type=${this.type || "button"} aria-label=${this.label || nothing} title=${this.label || nothing} aria-pressed=${pressed}
      aria-haspopup=${this.popup || nothing} aria-expanded=${this.popup ? String(Boolean(this.expanded)) : nothing}><slot></slot></button>`;
  }
}

if (!customElements.get("ui-button")) customElements.define("ui-button", UiButton);
