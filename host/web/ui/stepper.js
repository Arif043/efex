// <ui-stepper value min max step label name less-label more-label>: a number made a step smaller or larger, as the
// stepper of an iPhone: the number, and beside it − and + in one control. Held down, a button goes on stepping.
// The arrow keys step it too, Home and End go to "min" and "max". "value" is a number; "name" lets a form find it.
// Fires "change".
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { t } from "./texts.js";
import { control, told } from "./tokens.js";

const minus = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>`;
const plus = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14 M5 12h14"/></svg>`;

export class UiStepper extends LitElement {
  static properties = { value: { type: Number }, min: { type: Number }, max: { type: Number }, step: { type: Number }, label: {}, name: { reflect: true },
    lessLabel: { attribute: "less-label" }, moreLabel: { attribute: "more-label" }, disabled: { type: Boolean, reflect: true } };
  static styles = [control, css`
    :host { display: inline-flex; align-items: center; gap: 10px; }
    output { min-width: 2ch; text-align: right; font-variant-numeric: tabular-nums; }
    .both { display: inline-flex; align-items: center; height: var(--ui-height); border-radius: var(--ui-radius); background: var(--ui-control); }
    button { display: grid; place-items: center; width: calc(var(--ui-height) * 1.55); height: 100%; padding: 0; border: 0; border-radius: inherit;
      background: transparent; color: var(--ui-ink); cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-select: none; }
    button:disabled { color: var(--ui-muted); opacity: 0.45; cursor: default; }
    @media (hover: hover) { button:not(:disabled):hover { background: var(--ui-control); } }
    button:not(:disabled):active { background: var(--ui-control); }
    .both > i { width: 0.5px; height: 55%; background: var(--ui-line); }
    svg { width: 0.95em; height: 0.95em; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }`];

  constructor() {
    super();
    Object.assign(this, { value: 0, min: -Infinity, max: Infinity, step: 1, label: "", lessLabel: t("Less"), moreLabel: t("More") });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.release();
  }

  // The value one step further, kept between min and max and on the steps.
  by(steps) {
    const next = Math.min(this.max, Math.max(this.min, Number(this.value || 0) + steps * this.step));
    const decimals = String(this.step).split(".")[1]?.length || 0;
    this.set(Number(next.toFixed(decimals)));
  }

  set(next) {
    if (this.disabled || next === this.value) return;
    this.value = next;
    told(this, "change");
  }

  // Pressed: one step at once, then more while it is held.
  hold(steps, event) {
    if (event.button) return;
    event.preventDefault();
    event.currentTarget.focus();
    this.by(steps);
    this.release();
    this.wait = setTimeout(() => { this.again = setInterval(() => this.by(steps), 80); }, 420);
    window.addEventListener("pointerup", () => this.release(), { once: true });
    window.addEventListener("pointercancel", () => this.release(), { once: true });
  }

  release() {
    clearTimeout(this.wait);
    clearInterval(this.again);
  }

  keyed(event) {
    const moves = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 };
    if (event.key in moves) this.by(moves[event.key]);
    else if (event.key === "Home" && Number.isFinite(this.min)) this.set(this.min);
    else if (event.key === "End" && Number.isFinite(this.max)) this.set(this.max);
    else if (event.key === "Enter" || event.key === " ") this.by(event.target.dataset.steps === "-1" ? -1 : 1);
    else return;
    event.preventDefault();
  }

  render() {
    const value = Number(this.value || 0);
    return html`<output aria-hidden="true">${value}</output>
      <span class="both" role="spinbutton" aria-label=${this.label} aria-valuenow=${value} aria-valuemin=${Number.isFinite(this.min) ? this.min : nothing}
        aria-valuemax=${Number.isFinite(this.max) ? this.max : nothing} aria-disabled=${this.disabled ? "true" : "false"} @keydown=${this.keyed}>
        <button type="button" data-steps="-1" aria-label=${this.lessLabel} ?disabled=${this.disabled || value <= this.min} @pointerdown=${(event) => this.hold(-1, event)}>${minus}</button><i></i>
        <button type="button" data-steps="1" aria-label=${this.moreLabel} ?disabled=${this.disabled || value >= this.max} @pointerdown=${(event) => this.hold(1, event)}>${plus}</button></span>`;
  }
}

if (!customElements.get("ui-stepper")) customElements.define("ui-stepper", UiStepper);
