// <ui-more lines more less open>: words that may be long, cut after their first lines until they are asked for: a
// prompt, an answer, a description. What it holds shows up to "lines" lines (6) and fades out there; a button under
// it, with the words of "more" and "less", shows all of it and cuts it again. What is only a little longer than its
// lines is shown whole, and then there is no button: nothing is hidden for the sake of two lines. "open": all of it
// shows. Fires "toggle". It measures what it holds, so it follows words that change and a place that gets narrower.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { t } from "./texts.js";
import { control, told } from "./tokens.js";

const SPARE = 2;  // lines more than its own that are not worth a button

export class UiMore extends LitElement {
  static properties = { lines: { type: Number }, more: {}, less: {}, open: { type: Boolean, reflect: true }, long: { state: true }, limit: { state: true } };
  static styles = [control, css`
    :host { display: grid; gap: 6px; min-width: 0; }
    .cut { min-width: 0; overflow: hidden; }
    .cut.short { mask-image: linear-gradient(#000 calc(100% - 2.6em), transparent); -webkit-mask-image: linear-gradient(#000 calc(100% - 2.6em), transparent); }
    button { justify-self: start; margin: 0 0 0 -6px; padding: 2px 6px; border: 0; border-radius: 6px; background: none; font: inherit; font-size: var(--ui-small); font-weight: 600;
      color: var(--ui-accent); cursor: pointer; }
    @media (hover: hover) { button:hover { background: var(--ui-control); } }
    @media (pointer: coarse) { button { padding-block: 8px; } }`];

  constructor() {
    super();
    Object.assign(this, { lines: 6, more: t("More"), less: t("Less"), open: false, long: false, limit: 0 });
  }

  firstUpdated() {
    this.watch = new ResizeObserver(() => this.measure());
    this.watch.observe(this.renderRoot.querySelector(".all"));
  }

  connectedCallback() {
    super.connectedCallback();
    const all = this.renderRoot?.querySelector(".all");
    if (all) this.watch?.observe(all);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.watch?.disconnect();
  }

  updated(changed) {
    if (changed.has("lines")) this.measure();
  }

  // Whether what it holds is longer than its lines, and how high those are here.
  measure() {
    const all = this.renderRoot.querySelector(".all");
    const look = getComputedStyle(this.firstElementChild || all);  // the lines are those of what it holds
    const line = parseFloat(look.lineHeight) || parseFloat(look.fontSize) * 1.3;
    this.limit = Math.round(line * this.lines);
    this.long = all.scrollHeight > this.limit + line * SPARE;
  }

  flip() {
    this.open = !this.open;
    told(this, "toggle");
    if (!this.open) this.scrollIntoView({ block: "nearest" });  // cut again, its beginning stays in sight
  }

  render() {
    const short = this.long && !this.open;
    return html`<div class=${short ? "cut short" : "cut"} style=${short ? `max-height: ${this.limit}px` : ""}><div class="all"><slot></slot></div></div>
      ${this.long ? html`<button type="button" aria-expanded=${this.open ? "true" : "false"} @click=${this.flip}>${this.open ? this.less : this.more}</button>` : nothing}`;
  }
}

if (!customElements.get("ui-more")) customElements.define("ui-more", UiMore);
