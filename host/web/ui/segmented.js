// <ui-segmented .options=${[[value, text, icon]]} value label>: one of a few, all in sight. One raised field
// marks what is chosen and glides to the next choice. An option may bring an icon (a template with an svg).
// "compact": only the icons show, the words stay as names. .off: values that cannot be chosen now. Fires "change".
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control, lineIcon, told } from "./tokens.js";

export class UiSegmented extends LitElement {
  static properties = { value: {}, options: { attribute: false }, off: { attribute: false }, label: {}, compact: { type: Boolean, reflect: true } };
  static styles = [control, lineIcon, css`
    :host { display: inline-flex; }
    /* The words always lie above the field that marks the choice, also while it glides: said outright, not left to the order they are drawn in. */
    div { position: relative; isolation: isolate; display: flex; gap: 2px; padding: 2px; border-radius: var(--ui-radius); background: var(--ui-control); }
    button { position: relative; z-index: 1; font: inherit; color: var(--ui-muted); border: 0; background: transparent; cursor: pointer; min-height: calc(var(--ui-height) - 4px); padding: 0 12px; border-radius: calc(var(--ui-radius) - 2px); white-space: nowrap;
      display: inline-flex; align-items: center; gap: 6px; }
    button:disabled { opacity: 0.45; cursor: default; }
    :host([compact]) span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    /* What is chosen is said by its colour and the field under it. Its type stays the same: another weight would
       draw the words anew and move every segment at the moment of the choice. */
    button[aria-checked="true"] { color: var(--ui-ink); }
    /* The field under what is chosen: one for all segments, placed by place() and moved from there. */
    /* It glides by its left edge, not by a shift: a shift is handed to the graphics layer, and Safari then draws
       that layer over the words for as long as it moves. */
    i { position: absolute; z-index: 0; top: 2px; bottom: 2px; left: var(--at, 0); width: var(--wide, 0); border-radius: calc(var(--ui-radius) - 2px);
      background: var(--ui-raised); box-shadow: var(--ui-lift); pointer-events: none; }
    @media (hover: hover) { button:not([aria-checked="true"], :disabled):hover { color: var(--ui-ink); } }
    @media (prefers-reduced-motion: no-preference) {
      i.placed { transition: left 300ms cubic-bezier(0.3, 1.2, 0.5, 1), width 300ms cubic-bezier(0.3, 1.2, 0.5, 1); }
      button { transition: color 200ms; }
    }`];

  constructor() {
    super();
    Object.assign(this, { options: [], off: [], value: "", label: "" });
  }

  firstUpdated() {
    this.sized = new ResizeObserver(() => this.place());  // a segment changes its width, e.g. when its type has loaded
    this.sized.observe(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.sized?.disconnect();
  }

  updated() {
    this.place();
  }

  // Puts the field under the segment that is chosen. The first place is taken at once, every later one glides.
  place() {
    const field = this.renderRoot.querySelector("i");
    const chosen = this.renderRoot.querySelector('button[aria-checked="true"]');
    if (field && !chosen) field.style.setProperty("--wide", "0px");  // nothing is chosen: no field lies under words it does not mean
    if (!field || !chosen) return;
    field.classList.toggle("placed", Boolean(this.placed));
    field.style.setProperty("--at", `${chosen.offsetLeft}px`);
    field.style.setProperty("--wide", `${chosen.offsetWidth}px`);
    this.placed = true;
  }

  choose(value) {
    if (value === this.value) return;
    this.value = value;
    told(this, "change");
  }

  render() {
    return html`<div role="radiogroup" aria-label=${this.label}><i aria-hidden="true"></i>${this.options.map(([value, text, icon]) =>
      html`<button role="radio" aria-checked=${value === this.value ? "true" : "false"} ?disabled=${this.off.includes(value)} title=${this.compact ? text : ""}
        @click=${() => this.choose(value)}>${icon || ""}<span>${text}</span></button>`)}</div>`;
  }
}

if (!customElements.get("ui-segmented")) customElements.define("ui-segmented", UiSegmented);
