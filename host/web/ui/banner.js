// <ui-banner text kind close-label>: what went wrong, floating at the foot of the app over its page until it is
// dealt with, as an alert banner. Unlike a ui-toast it does not go by itself: it stays until whoever holds it takes
// the text away (the next try worked) or it is closed with its ×, which fires "close". Without text it is not there.
// "kind": "bad" (the default) for what went wrong, "ok" for what is done and should still be read. What the element
// holds stands after the words, e.g. a button "Try again". It lies at the foot of the nearest positioned element
// above it, --ui-banner-bottom (20px) over its edge, e.g. above a field to write in. A screen reader hears it.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import "./button.js";
import { glyph, iconStyles } from "./icons.js";
import { t } from "./texts.js";
import { control, told } from "./tokens.js";

export class UiBanner extends LitElement {
  static properties = { text: { reflect: true }, kind: { reflect: true }, closeLabel: { attribute: "close-label" } };
  static styles = [control, iconStyles, css`
    :host { display: block; position: absolute; left: 50%; bottom: var(--ui-banner-bottom, 20px); translate: -50% 0; z-index: 3; width: max-content; max-width: min(560px, calc(100% - 32px)); }
    :host(:not([text])), :host([text=""]) { display: none; }
    .box { display: flex; align-items: center; gap: 10px; padding: 6px 6px 6px 14px; border-radius: var(--ui-box);
      background: color-mix(in srgb, var(--ui-bad) 12%, var(--ui-group)); color: var(--ui-bad);
      box-shadow: 0 0 0 1px color-mix(in srgb, var(--ui-bad) 55%, transparent), 0 8px 28px rgb(0 0 0 / 0.18); }
    :host([kind="ok"]) .box { background: color-mix(in srgb, var(--ui-accent) 12%, var(--ui-group)); color: var(--ui-accent);
      box-shadow: 0 0 0 0.5px var(--ui-line), 0 8px 28px rgb(0 0 0 / 0.18); }
    .mark { flex-shrink: 0; --ui-icon: 18px; }
    p { flex: 1; min-width: 0; margin: 4px 0; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
    ::slotted(*) { flex-shrink: 0; }
    ui-button { flex-shrink: 0; color: inherit; }
    @media (prefers-reduced-motion: no-preference) {
      .box { animation: rise 220ms cubic-bezier(0.2, 0.9, 0.3, 1); }
      @keyframes rise { from { opacity: 0; translate: 0 10px; } }
    }`];

  constructor() {
    super();
    Object.assign(this, { text: "", kind: "bad", closeLabel: t("Close") });
  }

  render() {
    const bad = this.kind !== "ok";
    return html`<div class="box" role=${bad ? "alert" : "status"}>${this.text ? html`<span class="mark">${glyph(bad ? "warn" : "check")}</span>
      <p>${this.text}</p><slot></slot><ui-button kind="quiet" icon label=${this.closeLabel} @click=${() => told(this, "close")}>${glyph("close")}</ui-button>` : nothing}</div>`;
  }
}

if (!customElements.get("ui-banner")) customElements.define("ui-banner", UiBanner);
