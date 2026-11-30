// <ui-slider min max step value label>: a value on a line. A thin track that fills up to a round knob. Fires
// "input" while the knob moves and "change" when it is let go.
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

const KNOB = css`appearance: none; -webkit-appearance: none; width: var(--ui-knob-size); height: var(--ui-knob-size); border: 0; border-radius: 50%;
  background: var(--ui-knob); box-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.14), 0 1px 3px rgb(0 0 0 / 0.28);`;

export class UiSlider extends LitElement {
  static override properties = { value: { type: Number }, min: { type: Number }, max: { type: Number }, step: { type: Number }, label: {}, disabled: { type: Boolean } };
  declare value: number;
  declare min: number;
  declare max: number;
  declare step: number;
  declare label: string;
  declare disabled: boolean;
  static override styles = [control, css`
    :host { display: block; min-width: 80px; }
    input { appearance: none; -webkit-appearance: none; display: block; width: 100%; height: var(--ui-knob-size); margin: 0; background: none; cursor: pointer; }
    /* The track is filled up to where the knob stands (--at, set as the value changes). */
    input::-webkit-slider-runnable-track { height: var(--ui-track); border-radius: 999px;
      background: linear-gradient(to right, var(--ui-accent) var(--at), var(--ui-control) var(--at)); }
    input::-moz-range-track { height: var(--ui-track); border-radius: 999px; background: var(--ui-control); }
    input::-moz-range-progress { height: var(--ui-track); border-radius: 999px; background: var(--ui-accent); }
    input::-webkit-slider-thumb { ${KNOB} margin-top: calc((var(--ui-track) - var(--ui-knob-size)) / 2); }
    input::-moz-range-thumb { ${KNOB} }
    input:disabled { opacity: 0.45; cursor: default; }
    input:focus-visible { outline: none; }
    input:focus-visible::-webkit-slider-thumb { outline: 3px solid color-mix(in srgb, var(--ui-accent) 55%, transparent); outline-offset: 1px; }`];

  constructor() {
    super();
    Object.assign(this, { min: 0, max: 100, step: 1, value: 0, label: "" });
  }

  private moved(event: Event): void {
    event.stopPropagation();  // the element itself says it, with its value already set
    this.value = Number((event.target as HTMLInputElement).value);
    told(this, event.type);
  }

  protected override render() {
    const at = this.max > this.min ? ((this.value - this.min) / (this.max - this.min)) * 100 : 0;
    return html`<input type="range" aria-label=${this.label} min=${this.min} max=${this.max} step=${this.step} .value=${String(this.value)}
      ?disabled=${this.disabled} style=${`--at: ${at}%`} @input=${this.moved} @change=${this.moved}>`;
  }
}

if (!customElements.get("ui-slider")) customElements.define("ui-slider", UiSlider);
