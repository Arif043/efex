// <ui-tag kind="accent|warn|bad">: a word that marks something, e.g. what a customer has or how late a day is.
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control } from "./tokens.js";

export class UiTag extends LitElement {
  static properties = { kind: { reflect: true } };
  static styles = [control, css`
    :host { display: inline-block; font-size: var(--ui-small); line-height: 1.5; padding: 1px 8px; border-radius: 999px; background: var(--ui-control); color: var(--ui-muted); white-space: nowrap; }
    :host([kind="accent"]) { background: color-mix(in srgb, var(--ui-accent) 15%, transparent); color: var(--ui-accent); }
    :host([kind="warn"]) { background: color-mix(in srgb, var(--ui-warn) 16%, transparent); color: var(--ui-warn); }
    :host([kind="bad"]) { background: color-mix(in srgb, var(--ui-bad) 14%, transparent); color: var(--ui-bad); }`];

  render() {
    return html`<slot></slot>`;
  }
}

if (!customElements.get("ui-tag")) customElements.define("ui-tag", UiTag);
