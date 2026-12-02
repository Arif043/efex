// <ui-time value="09:00" label name optional>: a time of the day, chosen as an hour and minutes from two short
// lists in one field. No clock opens over the page: the browser's own differs from browser to browser and looks
// like none of the widgets here. Minutes go in steps of five; a time between them that the field is given stays
// in the list. "optional": the time may be left out, the value is then "". Fires "change".
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

const two = (number) => String(number).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, hour) => two(hour));
const STEPS = Array.from({ length: 12 }, (_, step) => two(step * 5));

export class UiTime extends LitElement {
  static properties = { value: {}, label: {}, name: { reflect: true }, optional: { type: Boolean }, disabled: { type: Boolean, reflect: true } };
  static styles = [control, css`
    :host { display: inline-flex; }
    /* One field for both parts, as a line of text is one (input.js). */
    .box { display: inline-flex; align-items: center; min-height: var(--ui-height); padding: 0 4px; border-radius: var(--ui-radius);
      background: light-dark(rgb(118 118 128 / 0.07), rgb(255 255 255 / 0.06)); box-shadow: inset 0 0 0 0.5px light-dark(rgb(0 0 0 / 0.16), rgb(255 255 255 / 0.16)); }
    .box:focus-within { background: light-dark(#ffffff, rgb(0 0 0 / 0.22));
      box-shadow: inset 0 0 0 1px var(--ui-accent), 0 0 0 3px color-mix(in srgb, var(--ui-accent) 24%, transparent); }
    select { font: inherit; font-variant-numeric: tabular-nums; color: inherit; appearance: none; -webkit-appearance: none; border: 0; background: none; cursor: pointer;
      padding: 0 5px; min-height: calc(var(--ui-height) - 6px); border-radius: calc(var(--ui-radius) - 3px); text-align: center; text-align-last: center; }
    select:focus-visible { outline: none; background: color-mix(in srgb, var(--ui-accent) 20%, transparent); }
    @media (hover: hover) { select:not(:disabled):hover { background: var(--ui-control); } }
    span { color: var(--ui-muted); }
    :host([disabled]) .box { opacity: 0.45; }
    select:disabled { cursor: default; }
    @media (prefers-reduced-motion: no-preference) { .box { transition: box-shadow 160ms ease, background-color 160ms ease; } }`];

  constructor() {
    super();
    Object.assign(this, { value: "", label: "" });
  }

  // The hour and the minutes the value holds; two empty words for none.
  get parts() {
    const found = /^(\d\d):(\d\d)$/.exec(this.value || "");
    return found ? [found[1], found[2]] : ["", ""];
  }

  chosen(event, part) {
    event.stopPropagation();  // the element itself says it, with its value already set
    const parts = this.parts;
    parts[part] = event.target.value;
    this.value = parts[0] ? `${parts[0]}:${parts[1] || "00"}` : "";  // no hour: no time
    told(this, "change");
  }

  list(part, all, chosen) {
    const options = [...new Set([...(this.optional && part === 0 ? [""] : []), ...all, chosen])].filter((item) => item || this.optional).sort();
    return html`<select aria-label=${`${this.label} · ${part ? "min" : "h"}`} ?disabled=${this.disabled || (part === 1 && !this.parts[0])} @change=${(event) => this.chosen(event, part)}>
      ${options.map((item) => html`<option value=${item} ?selected=${item === chosen}>${item || "––"}</option>`)}</select>`;
  }

  render() {
    const [hour, minute] = this.parts;
    return html`<div class="box" role="group" aria-label=${this.label || nothing}>${this.list(0, HOURS, hour)}<span aria-hidden="true">:</span>${this.list(1, STEPS, minute)}</div>`;
  }
}

if (!customElements.get("ui-time")) customElements.define("ui-time", UiTime);
