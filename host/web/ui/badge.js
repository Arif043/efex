// <ui-badge alert>: a number beside something, how many there are of it, e.g. follow-ups beside a customer. Red with
// "alert": something is late. A sidebar item draws its own (sidebar.js); this one is for every other place.
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control } from "./tokens.js";

export class UiBadge extends LitElement {
  static properties = { alert: { type: Boolean, reflect: true } };
  static styles = [control, css`
    :host { display: inline-block; flex-shrink: 0; min-width: 20px; padding: 0 7px; border-radius: 999px; text-align: center; font-size: var(--ui-small);
      line-height: 1.5; font-weight: 500; font-variant-numeric: tabular-nums; background: var(--ui-control); color: var(--ui-ink); }
    :host([alert]) { background: var(--ui-bad); color: #fff; }`];

  render() {
    return html`<slot></slot>`;
  }
}

if (!customElements.get("ui-badge")) customElements.define("ui-badge", UiBadge);
