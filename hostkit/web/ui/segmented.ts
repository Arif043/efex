// <ui-segmented .options=${[[value, text]]} value label>: one of a few, all in sight. One raised field marks
// what is chosen and glides to the next choice. Fires "change".
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { type Choice, control, told } from "./tokens.js";

export class UiSegmented extends LitElement {
  static override properties = { value: {}, options: { attribute: false }, label: {} };
  declare value: string;
  declare options: readonly Choice[];
  declare label: string;
  private sized?: ResizeObserver;
  private placed = false;  // whether the field has stood somewhere already: only then it glides
  static override styles = [control, css`
    :host { display: inline-flex; }
    div { position: relative; display: flex; gap: 2px; padding: 2px; border-radius: var(--ui-radius); background: var(--ui-control); }
    button { position: relative; font: inherit; color: var(--ui-muted); border: 0; background: transparent; cursor: pointer; min-height: calc(var(--ui-height) - 4px); padding: 0 12px; border-radius: calc(var(--ui-radius) - 2px); white-space: nowrap; }
    button[aria-checked="true"] { color: var(--ui-ink); font-weight: 500; }
    /* The field under what is chosen: one for all segments, placed by place() and moved from there. */
    i { position: absolute; top: 2px; bottom: 2px; left: 0; width: var(--wide, 0); translate: var(--at, 0) 0; border-radius: calc(var(--ui-radius) - 2px);
      background: var(--ui-raised); box-shadow: var(--ui-lift); pointer-events: none; }
    @media (hover: hover) { button:not([aria-checked="true"]):hover { color: var(--ui-ink); } }
    @media (prefers-reduced-motion: no-preference) {
      i.placed { transition: translate 300ms cubic-bezier(0.3, 1.2, 0.5, 1), width 300ms cubic-bezier(0.3, 1.2, 0.5, 1); }
      button { transition: color 200ms; }
    }`];

  constructor() {
    super();
    Object.assign(this, { options: [], value: "", label: "" });
  }

  protected override firstUpdated(): void {
    this.sized = new ResizeObserver(() => this.place());  // a segment changes its width, e.g. when its type has loaded
    this.sized.observe(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.sized?.disconnect();
  }

  protected override updated(): void {
    this.place();
  }

  // Puts the field under the segment that is chosen. The first place is taken at once, every later one glides.
  private place(): void {
    const field = this.renderRoot.querySelector<HTMLElement>("i");
    const chosen = this.renderRoot.querySelector<HTMLElement>('button[aria-checked="true"]');
    if (!field || !chosen) return;
    field.classList.toggle("placed", this.placed);
    field.style.setProperty("--at", `${chosen.offsetLeft}px`);
    field.style.setProperty("--wide", `${chosen.offsetWidth}px`);
    this.placed = true;
  }

  private choose(value: string): void {
    if (value === this.value) return;
    this.value = value;
    told(this, "change");
  }

  protected override render() {
    return html`<div role="radiogroup" aria-label=${this.label}><i aria-hidden="true"></i>${this.options.map(([value, text]) =>
      html`<button role="radio" aria-checked=${value === this.value ? "true" : "false"} @click=${() => this.choose(value)}>${text}</button>`)}</div>`;
  }
}

if (!customElements.get("ui-segmented")) customElements.define("ui-segmented", UiSegmented);
