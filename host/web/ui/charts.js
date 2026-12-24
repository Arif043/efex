// Drawings of numbers. What they show also stands in words where they are used: a drawing is read at a glance, the
// words say it exactly.
//
// <ui-ring value total kind label>: how many of a whole, as a ring with "value/total" in its middle. "kind" is what
// that means: "ok" (green, as without it), "warn" or "bad". "label" is what a screen reader hears. --ui-ring: its size (92px).
//
// <ui-meter value series>: one share of a whole as a thin bar, "value" from 0 to 1, in the colour of the series
// (1 to 5; without it the grey of the rest), so a row can be found again in a drawing of columns.
//
// <ui-columns .columns .series .format value label>: what each of a row of things is made of, as stacked columns
// over a scale. columns: [{ id, label, title, values }], the oldest first: "label" stands under the column ("" for
// none), "title" names it where the pointer or the keyboard is, "values" is { name of a series: number }. series:
// [{ name, title, rest }], from the bottom up; each of the first five has a colour of its own, "rest" is the grey one
// for all others together. format: a number as people read it. A column is a button: a press sets "value" to its id
// ("" on a second press) and fires "change".
//
// <ui-days .dates weeks label none more empty>: the days of the last weeks (14), darker where more happened, as a
// calendar of weeks from Monday on. dates: the moments that count. A gap is what one looks for here. "none" and
// "more" are the words at the two ends of its key, "empty" what a day without any says, "label" what a screen
// reader hears.
import { LitElement, css, html, nothing, svg } from "../kit/vendor/lit.js";
import { calendar, scale } from "./figures.js";
import { locale } from "./texts.js";
import { control, told } from "./tokens.js";

const language = locale;  // the reader's, as the other widgets
const plain = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
const month = new Intl.DateTimeFormat(language, { month: "short" });
const long = new Intl.DateTimeFormat(language, { dateStyle: "full" });
const SERIES = 5;

// The colour of the nth series, from 1 on; anything else is the rest.
export const seriesColour = (slot) => (slot >= 1 && slot <= SERIES ? `var(--ui-series-${slot})` : "var(--ui-series-rest)");

export class UiRing extends LitElement {
  static properties = { value: { type: Number }, total: { type: Number }, kind: { reflect: true }, label: {} };
  static styles = [control, css`
    :host { position: relative; display: inline-grid; place-items: center; width: var(--ui-ring, 92px); aspect-ratio: 1; flex-shrink: 0; --ring: light-dark(#1f8a3b, #34c759); }
    :host([kind="warn"]) { --ring: light-dark(#d98200, #ff9f0a); }
    :host([kind="bad"]) { --ring: light-dark(#d70015, #ff453a); }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; rotate: -90deg; fill: none; stroke-width: 9; }
    .track { stroke: var(--ui-control); }
    .arc { stroke: var(--ring); stroke-linecap: round; }
    b { font-size: calc(var(--ui-ring, 92px) * 0.235); font-weight: 650; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
    b small { font-size: 0.63em; font-weight: 500; }
    @media (prefers-reduced-motion: no-preference) { .arc { transition: stroke-dashoffset 700ms cubic-bezier(0.2, 0.9, 0.3, 1); } }`];

  render() {
    const value = this.value || 0, total = this.total || 0;
    const round = 2 * Math.PI * 43, share = total ? Math.min(1, Math.max(0, value / total)) : 0;
    return html`<svg viewBox="0 0 100 100" role="img" aria-label=${this.label || `${value}/${total}`}><circle class="track" cx="50" cy="50" r="43"></circle>
        ${share ? svg`<circle class="arc" cx="50" cy="50" r="43" stroke-dasharray=${round} stroke-dashoffset=${round * (1 - share)}></circle>` : nothing}</svg>
      <b aria-hidden="true">${value}<small>/${total}</small></b>`;
  }
}

export class UiMeter extends LitElement {
  static properties = { value: { type: Number }, series: { type: Number } };
  static styles = [control, css`
    :host { display: block; height: 6px; border-radius: 3px; background: var(--ui-control); overflow: hidden; }
    i { display: block; height: 100%; min-width: 3px; border-radius: 3px; }`];

  render() {
    const share = Math.min(1, Math.max(0, this.value || 0));
    return html`<i style="width: ${share * 100}%; background: ${seriesColour(this.series)}"></i>`;
  }
}

export class UiColumns extends LitElement {
  static properties = { columns: { attribute: false }, series: { attribute: false }, format: { attribute: false }, value: {}, label: {} };
  static styles = [control, css`
    :host { display: grid; gap: 16px; }
    .columns { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0 10px; }
    .lines { display: flex; flex-direction: column-reverse; justify-content: space-between; height: var(--ui-plot, 170px); margin-block: -0.55em; font-size: 0.72rem; line-height: 1.1em; color: var(--ui-muted);
      text-align: right; font-variant-numeric: tabular-nums; }
    .plot { position: relative; display: flex; justify-content: space-around; height: var(--ui-plot, 170px); background: repeating-linear-gradient(to top, var(--ui-line) 0 1px, transparent 1px calc(100% / var(--steps)));
      border-top: 1px solid var(--ui-line); }
    .column { position: relative; flex: 1 1 0; max-width: 64px; min-width: 0; height: 100%; display: flex; flex-direction: column-reverse; align-items: center; padding: 0; border: 0; background: none;
      font: inherit; color: inherit; cursor: pointer; }
    .column i { position: relative; display: block; width: min(24px, 68%); background: var(--fill) content-box; }
    .column i + i { padding-bottom: 2px; }
    .column i:last-of-type { border-radius: 4px 4px 0 0; }
    .column::before { content: ""; position: absolute; inset: 0 2px; border-radius: 8px; background: transparent; }
    .column[aria-expanded="true"]::before { background: var(--ui-control); }
    .labels { grid-column: 2; display: flex; justify-content: space-around; margin-top: 6px; font-size: 0.72rem; color: var(--ui-muted); }
    .labels span { flex: 1 1 0; max-width: 64px; min-width: 0; display: flex; justify-content: center; white-space: nowrap; }
    .labels span:last-child { justify-content: flex-end; }
    .tip { position: absolute; z-index: 3; bottom: calc(100% - 40px); left: 50%; display: none; gap: 4px; min-width: 206px; padding: 10px 12px; border-radius: 12px; background: var(--ui-material);
      backdrop-filter: var(--ui-blur); -webkit-backdrop-filter: var(--ui-blur); box-shadow: var(--ui-float), 0 0 0 0.5px var(--ui-line); font-size: 0.8rem; text-align: left; pointer-events: none; }
    .late .tip { left: auto; right: 50%; }
    .tip strong { font-size: 0.95rem; }
    .tip small { font-size: 0.82em; color: var(--ui-muted); }
    .tip > span { display: grid; grid-template-columns: 10px minmax(0, 1fr) auto; align-items: center; gap: 7px; }
    .tip > span::before { content: ""; height: 3px; border-radius: 2px; background: var(--fill); }
    .tip em { font-style: normal; color: var(--ui-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .column:focus-visible .tip { display: grid; }
    @media (hover: hover) { .column:hover .tip { display: grid; } .column:hover i { filter: brightness(1.12); } .column:hover::before { background: var(--ui-control); } }
    .legend { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 0.8rem; color: var(--ui-muted); }
    .legend span { display: inline-flex; align-items: center; gap: 6px; }
    .legend span::before { content: ""; width: 10px; height: 10px; border-radius: 3px; background: var(--fill); }
    @media (prefers-reduced-motion: no-preference) {
      .column i { transform-origin: bottom; animation: rise 500ms cubic-bezier(0.2, 0.9, 0.3, 1) backwards; }
      @keyframes rise { from { translate: 0 24px; opacity: 0; } }
    }`];

  constructor() {
    super();
    Object.assign(this, { columns: [], series: [], format: null, value: "" });
  }

  choose(id) {
    this.value = this.value === id ? "" : id;
    told(this, "change");
  }

  render() {
    const said = this.format || ((number) => plain.format(number));
    const series = (this.series || []).map((one, at) => ({ ...one, colour: seriesColour(one.rest ? 0 : at + 1) }));
    const shown = this.columns || [];
    // every column cut into the series that are in it, from the bottom up
    const cuts = shown.map((column) => series.map((one) => ({ ...one, value: column.values?.[one.name] || 0 })).filter((piece) => piece.value > 0));
    const sums = cuts.map((pieces) => pieces.reduce((sum, piece) => sum + piece.value, 0));
    const lines = scale(Math.max(0, ...sums)), top = lines.at(-1);
    const column = (one, at) => html`<button type="button" class="column ${at >= shown.length / 2 ? "late" : ""}" aria-expanded=${one.id === this.value ? "true" : "false"} @click=${() => this.choose(one.id)}
        aria-label=${`${one.title || one.label}: ${said(sums[at])}. ${cuts[at].map((piece) => `${piece.title} ${said(piece.value)}`).join(", ")}`}>
        ${cuts[at].map((piece) => html`<i style="height: ${(piece.value / top) * 100}%; --fill: ${piece.colour}"></i>`)}
        <span class="tip"><strong>${said(sums[at])}</strong><small>${one.title || one.label}</small>
          ${[...cuts[at]].reverse().map((piece) => html`<span style="--fill: ${piece.colour}"><em>${piece.title}</em>${said(piece.value)}</span>`)}</span></button>`;
    return html`<div class="columns" role="group" aria-label=${this.label || nothing}><div class="lines" aria-hidden="true">${lines.map((line) => html`<span>${line ? said(line) : "0"}</span>`)}</div>
        <div class="plot" style="--steps: ${lines.length - 1}">${shown.map(column)}</div>
        <div class="labels" aria-hidden="true">${shown.map((one) => html`<span>${one.label}</span>`)}</div></div>
      ${series.length > 1 ? html`<div class="legend">${series.map((one) => html`<span style="--fill: ${one.colour}">${one.title}</span>`)}</div>` : nothing}`;
  }
}

const shade = (count) => ["", "one", "two"][count] ?? "more";

export class UiDays extends LitElement {
  static properties = { dates: { attribute: false }, weeks: { type: Number }, label: {}, none: {}, more: {}, empty: {} };
  static styles = [control, css`
    :host { display: grid; gap: 16px; }
    .weeks { display: grid; grid-auto-flow: column; grid-template-rows: auto repeat(7, 1fr); grid-auto-columns: minmax(0, 1fr); gap: 3px; }
    .weeks small { height: 1.5em; white-space: nowrap; font-size: 0.72rem; color: var(--ui-muted); }
    .weeks i { aspect-ratio: 1; border-radius: 28%; background: var(--ui-control); }
    .weeks .ahead { visibility: hidden; }
    .weeks .today { box-shadow: 0 0 0 1.5px var(--ui-ink); }
    .key { display: flex; align-items: center; gap: 4px; font-size: 0.76rem; color: var(--ui-muted); }
    .key i { width: 11px; height: 11px; border-radius: 3px; background: var(--ui-control); }
    .key i:first-of-type { margin-left: 4px; } .key i:last-of-type { margin-right: 4px; }
    .weeks .one, .key .one { background: var(--ui-day-1); } .weeks .two, .key .two { background: var(--ui-day-2); } .weeks .more, .key .more { background: var(--ui-day-3); }`];

  constructor() {
    super();
    Object.assign(this, { dates: [], weeks: 14, label: "", none: "", more: "", empty: "0" });
  }

  render() {
    const shown = calendar(this.dates || [], this.weeks);
    const today = new Date().toDateString();
    const named = (week, at) => { const first = week[0].date; return at === 0 || first.getMonth() !== shown[at - 1][0].date.getMonth() ? first : null; };
    // the first month is left out where the next begins right beside it
    const word = (week, at) => { const first = named(week, at); return first && !(at === 0 && shown[1] && named(shown[1], 1)) && !(at === 0 && shown[2] && named(shown[2], 2)) ? month.format(first) : ""; };
    return html`<div class="weeks" role="img" aria-label=${this.label || nothing}>
        ${shown.map((week, at) => html`<small>${word(week, at)}</small>${week.map((one) => html`<i class="${shade(one.count)} ${one.ahead ? "ahead" : ""} ${one.date.toDateString() === today ? "today" : ""}"
          title=${`${long.format(one.date)}: ${one.count || this.empty}`}></i>`)}`)}</div>
      ${this.none || this.more ? html`<div class="key" aria-hidden="true">${this.none}<i></i><i class="one"></i><i class="two"></i><i class="more"></i>${this.more}</div>` : nothing}`;
  }
}

for (const [name, widget] of [["ui-ring", UiRing], ["ui-meter", UiMeter], ["ui-columns", UiColumns], ["ui-days", UiDays]]) if (!customElements.get(name)) customElements.define(name, widget);
