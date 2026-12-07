// <ui-toast text duration>: a short line that says what just happened ("Saved"), at the upper edge over everything,
// as a banner on a phone. It comes when "text" is set and goes by itself after "duration" ms (2200), later while the
// pointer or the keyboard is on it; then it fires "close" and whoever holds it takes the text away. A screen reader
// hears it. It is for what matters little and shows elsewhere too: what must not be missed is a ui-note or a ui-sheet.
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

const NOTIFY = "ariaNotify" in Element.prototype;

export class UiToast extends LitElement {
  static properties = { text: {}, duration: { type: Number } };
  static styles = [control, css`
    :host { display: contents; }
    [popover] { inset: 18px auto auto 50%; translate: -50% 0; margin: 0; border: 0; max-width: calc(100vw - 32px); padding: 9px 18px; border-radius: 999px;
      color: var(--ui-ink); font: 500 var(--ui-size)/1.3 var(--ui-font); background: var(--ui-material); backdrop-filter: var(--ui-blur); -webkit-backdrop-filter: var(--ui-blur);
      box-shadow: 0 0 0 0.5px var(--ui-line), var(--ui-float); overflow-wrap: anywhere; }
    .heard { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    @media (prefers-reduced-motion: no-preference) {
      [popover] { opacity: 0; translate: -50% -24px; transition: opacity, translate, display, overlay; transition-duration: 0.24s;
        transition-timing-function: cubic-bezier(0.2, 0.9, 0.3, 1); transition-behavior: allow-discrete; }
      [popover]:popover-open { opacity: 1; translate: -50% 0; @starting-style { opacity: 0; translate: -50% -24px; } }
    }`];

  constructor() {
    super();
    Object.assign(this, { text: "", duration: 2200 });
  }

  updated(changed) {
    if (!changed.has("text")) return;
    const line = this.renderRoot.querySelector("[popover]");
    clearTimeout(this.timer);
    if (!this.text) {
      line.hidePopover();
      return;
    }
    line.showPopover();
    if (NOTIFY) this.ariaNotify(this.text);
    this.timer = setTimeout(() => this.end(line), this.duration);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this.timer);
  }

  // It stays while the pointer or the keyboard is on it.
  end(line) {
    if (line.matches(":hover, :focus-within")) {
      this.timer = setTimeout(() => this.end(line), 800);
      return;
    }
    line.hidePopover();
    told(this, "close");
  }

  render() {
    // Without ariaNotify a live region says it: one that is always there, so it is heard when its words change.
    return html`<div popover="manual">${this.text}</div>${NOTIFY ? "" : html`<div class="heard" role="status">${this.text}</div>`}`;
  }
}

if (!customElements.get("ui-toast")) customElements.define("ui-toast", UiToast);
