// <ui-activity label>: something is at work and nobody knows for how long, as the activity indicator of an iPhone:
// a ring of spokes that turns, in the colour and size of the words around it. Beside words that say what is at work
// it says nothing itself; alone it needs "label", which a screen reader hears.
//
// <ui-progress value label ring>: how far something has come, as a progress view: "value" from 0 to 1 on a thin
// line, or with "ring" on a small circle in the size of the words. Without "value" nobody knows how far: the line
// runs on and on, the ring is an activity indicator.
import { LitElement, css, html, nothing, svg } from "../kit/vendor/lit.js";
import { control } from "./tokens.js";

const SPOKES = 8;
const spokes = svg`${Array.from({ length: SPOKES }, (_, n) => svg`<line x1="12" y1="3" x2="12" y2="7.5" transform="rotate(${n * (360 / SPOKES)} 12 12)"
  opacity=${(0.25 + (0.75 * n) / (SPOKES - 1)).toFixed(2)}></line>`)}`;

export class UiActivity extends LitElement {
  static properties = { label: {} };
  static styles = [control, css`
    :host { display: inline-flex; vertical-align: -0.2em; flex-shrink: 0; }
    svg { width: var(--ui-activity, 1.15em); height: var(--ui-activity, 1.15em); fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
    @media (prefers-reduced-motion: no-preference) { svg { animation: turn 0.8s steps(${SPOKES}) infinite; } }
    @media (prefers-reduced-motion: reduce) { svg { animation: breathe 1.6s ease-in-out infinite; } }
    @keyframes turn { to { rotate: 1turn; } }
    @keyframes breathe { 50% { opacity: 0.35; } }`];

  render() {
    return html`<svg viewBox="0 0 24 24" role=${this.label ? "progressbar" : nothing} aria-label=${this.label || nothing}
      aria-hidden=${this.label ? nothing : "true"}>${spokes}</svg>`;
  }
}

export class UiProgress extends LitElement {
  static properties = { value: { type: Number }, label: {}, ring: { type: Boolean, reflect: true } };
  static styles = [control, css`
    :host { display: block; }
    :host([ring]) { display: inline-flex; vertical-align: -0.2em; flex-shrink: 0; }
    .line { position: relative; height: 4px; border-radius: 999px; background: var(--ui-control); overflow: hidden; }
    .done { position: absolute; inset: 0 auto 0 0; border-radius: inherit; background: var(--ui-accent); }
    .line.open .done { width: 30%; }
    @media (prefers-reduced-motion: no-preference) {
      .done { transition: width 0.25s ease-out; }
      .line.open .done { animation: run 1.3s ease-in-out infinite; }
    }
    @media (prefers-reduced-motion: reduce) { .line.open .done { width: 100%; animation: breathe 1.6s ease-in-out infinite; } }
    @keyframes run { from { translate: -100% 0; } to { translate: 340% 0; } }
    @keyframes breathe { 50% { opacity: 0.35; } }
    svg { width: var(--ui-activity, 1.15em); height: var(--ui-activity, 1.15em); rotate: -90deg; fill: none; stroke-width: 3.2; }
    .track { stroke: var(--ui-control); }
    .arc { stroke: var(--ui-accent); stroke-linecap: round; }
    @media (prefers-reduced-motion: no-preference) { .arc { transition: stroke-dashoffset 0.25s ease-out; } }`];

  get known() {
    return typeof this.value === "number" && !Number.isNaN(this.value);
  }

  render() {
    if (this.ring && !this.known) return html`<ui-activity label=${this.label || nothing}></ui-activity>`;
    const share = this.known ? Math.min(1, Math.max(0, this.value)) : 0;
    const told = { role: "progressbar", label: this.label || nothing, now: this.known ? Math.round(share * 100) : nothing };
    if (this.ring) {
      const round = 2 * Math.PI * 9;
      return html`<svg viewBox="0 0 24 24" role=${told.role} aria-label=${told.label} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${told.now}>
        <circle class="track" cx="12" cy="12" r="9"></circle>
        <circle class="arc" cx="12" cy="12" r="9" stroke-dasharray=${round} stroke-dashoffset=${round * (1 - share)} opacity=${share ? 1 : 0}></circle></svg>`;
    }
    return html`<div class="line ${this.known ? "" : "open"}" role=${told.role} aria-label=${told.label} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${told.now}>
      <div class="done" style=${this.known ? `width: ${share * 100}%` : ""}></div></div>`;
  }
}

for (const [name, widget] of [["ui-activity", UiActivity], ["ui-progress", UiProgress]]) if (!customElements.get(name)) customElements.define(name, widget);
