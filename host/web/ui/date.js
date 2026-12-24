// <ui-date value="2026-12-08" label name required optional min max today-label none-label>: a day, as the compact
// date picker of an iPhone: a field that says the day in the reader's words, and a press on it opens a month to
// choose from, over the page. The month turns with the arrows beside its name, the year is chosen from a list
// (for a birthday decades back). In the month the arrow keys move a day or a week, Page Up and Page Down a month,
// Home and End to the start and end of the week; Enter or Space chooses, Escape closes. "Today" (today-label) goes
// to today. "value" is YYYY-MM-DD, "" for none; "optional" offers "None" (none-label). "min", "max": the first and
// the last day that can be chosen. check() says whether it is filled as it must be. Fires "change".
// "time": a time of the day too, a ui-time beside the day, as an iPhone puts it; "value" is then YYYY-MM-DDTHH:MM.
// A day chosen without a time takes the time it is now (on five minutes), a time chosen without a day takes today.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { glyph, iconStyles } from "./icons.js";
import { locale, t } from "./texts.js";
import "./time.js";
import { control, told } from "./tokens.js";

const ANCHORED = CSS.supports("position-area: block-end");
// The reader's language with the region they live in, as the words of the apps and the pages of the host.
const language = locale;
// The word for a year, in the reader's language, for the list of years.
const YEAR = (() => {
  try {
    return new Intl.DisplayNames(language, { type: "dateTimeField" }).of("year");
  } catch {
    return "Year";
  }
})();
const two = (number) => String(number).padStart(2, "0");
const iso = (day) => `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`;
const parse = (text) => {
  const found = /^(\d{4})-(\d\d)-(\d\d)(T\d\d:\d\d)?$/.exec(text || "");
  return found ? new Date(Number(found[1]), Number(found[2]) - 1, Number(found[3])) : null;
};
// The time it is now, on five minutes, as an iPhone offers it.
const fiveMinutes = () => {
  const at = new Date();
  return `${two(at.getHours())}:${two(at.getMinutes() - (at.getMinutes() % 5))}`;
};
const shifted = (day, days) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + days);
const monthOn = (day, months) => {
  const last = new Date(day.getFullYear(), day.getMonth() + months + 1, 0).getDate();  // 31 January and a month on is 28 February
  return new Date(day.getFullYear(), day.getMonth() + months, Math.min(day.getDate(), last));
};
// The first day of the week where the reader lives: Monday, Sunday in the United States and some other places.
const FIRST = (() => {
  try {
    const locale = new Intl.Locale(language);
    return ((locale.getWeekInfo?.() || locale.weekInfo)?.firstDay ?? 1) % 7;
  } catch {
    return 1;
  }
})();

export class UiDate extends LitElement {
  static properties = { value: {}, label: {}, name: { reflect: true }, required: { type: Boolean }, optional: { type: Boolean }, min: {}, max: {},
    time: { type: Boolean },
    todayLabel: { attribute: "today-label" }, noneLabel: { attribute: "none-label" }, disabled: { type: Boolean, reflect: true },
    invalid: { type: Boolean, reflect: true }, open: { state: true }, shown: { state: true }, focused: { state: true } };
  static styles = [control, iconStyles, css`
    :host { display: inline-flex; gap: 6px; }
    /* One field, as a line of text is one (input.js). */
    .field { display: inline-flex; align-items: center; gap: 8px; min-height: var(--ui-height); padding: 0 10px; border: 0; border-radius: var(--ui-radius);
      font: inherit; font-variant-numeric: tabular-nums; color: var(--ui-ink); cursor: pointer; text-align: left;
      background: light-dark(rgb(118 118 128 / 0.07), rgb(255 255 255 / 0.06)); box-shadow: inset 0 0 0 0.5px light-dark(rgb(0 0 0 / 0.16), rgb(255 255 255 / 0.16)); }
    .field .none { color: var(--ui-muted); }
    .field svg { color: var(--ui-muted); --ui-icon: 1em; }
    .field:focus-visible, .field[aria-expanded="true"] { outline: none; background: light-dark(#ffffff, rgb(0 0 0 / 0.22));
      box-shadow: inset 0 0 0 1px var(--ui-accent), 0 0 0 3px color-mix(in srgb, var(--ui-accent) 24%, transparent); }
    :host([invalid]) .field { box-shadow: inset 0 0 0 1px var(--ui-bad), 0 0 0 3px color-mix(in srgb, var(--ui-bad) 20%, transparent); }
    :host([disabled]) .field { opacity: 0.45; cursor: default; }

    [popover] { border: 0; margin: 6px 0; padding: 10px; width: 292px; max-width: calc(100vw - 16px); color: var(--ui-ink); font: inherit;
      background: color-mix(in srgb, var(--ui-group) 94%, transparent); backdrop-filter: var(--ui-blur); -webkit-backdrop-filter: var(--ui-blur);
      border-radius: 14px; box-shadow: 0 0 0 0.5px var(--ui-line), var(--ui-float); }
    @supports (position-area: block-end) {
      [popover] { inset: auto; position-area: block-end span-inline-end; position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline; }
    }
    @supports not (position-area: block-end) { [popover] { position: fixed; inset: auto; margin: 0; } }
    .head { display: flex; align-items: center; gap: 4px; padding: 0 2px 8px; }
    .head b { flex: 1; font-weight: 600; }
    select { font: inherit; font-weight: 600; color: var(--ui-accent); appearance: none; -webkit-appearance: none; border: 0; background: none; cursor: pointer;
      padding: 2px 6px; border-radius: 6px; font-variant-numeric: tabular-nums; }
    select:focus-visible { outline: none; background: color-mix(in srgb, var(--ui-accent) 20%, transparent); }
    .turn { display: grid; place-items: center; width: 30px; height: 30px; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--ui-accent); cursor: pointer; }
    .turn:disabled { color: var(--ui-muted); opacity: 0.4; cursor: default; }
    .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
    .grid abbr { text-decoration: none; text-align: center; font-size: var(--ui-small); color: var(--ui-muted); padding: 2px 0 4px; text-transform: uppercase; }
    .day { aspect-ratio: 1; display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: none; font: inherit; color: inherit;
      font-variant-numeric: tabular-nums; cursor: pointer; }
    .day.out { color: var(--ui-muted); opacity: 0.5; }
    .day.today { color: var(--ui-accent); font-weight: 600; }
    .day[aria-selected="true"] { background: var(--ui-fill); color: var(--ui-on-accent); font-weight: 600; }
    .day:disabled { opacity: 0.25; cursor: default; }
    .day:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: -2px; }
    @media (hover: hover) { .day:not(:disabled):not([aria-selected="true"]):hover, .turn:not(:disabled):hover { background: var(--ui-control); } }
    .foot { display: flex; justify-content: space-between; gap: 8px; padding-top: 8px; }
    .foot button { border: 0; background: none; font: inherit; color: var(--ui-accent); cursor: pointer; padding: 4px 6px; border-radius: 6px; }
    @media (hover: hover) { .foot button:hover { background: var(--ui-control); } }
    @media (prefers-reduced-motion: no-preference) {
      [popover] { opacity: 0; translate: 0 -4px; transition: opacity, translate, display, overlay; transition-duration: 0.15s; transition-behavior: allow-discrete; }
      [popover]:popover-open { opacity: 1; translate: 0 0; transition-duration: 0.1s; @starting-style { opacity: 0; translate: 0 -4px; } }
    }`];

  constructor() {
    super();
    Object.assign(this, { value: "", label: "", todayLabel: t("Today"), noneLabel: t("None"), open: false, shown: null, focused: null });
  }

  get day() {
    return parse(this.value);
  }

  // The time of the day in "value", "" for none or where the field holds no time.
  get clock() {
    return this.time ? /T(\d\d:\d\d)$/.exec(this.value || "")?.[1] || "" : "";
  }

  get list() {
    return this.renderRoot.querySelector("[popover]");
  }

  get field() {
    return this.renderRoot.querySelector(".field");
  }

  focus() {
    this.field?.focus();
  }

  // Whether it is filled as it must be; a field that must be and is not says so, and the keyboard goes there.
  check() {
    this.invalid = Boolean(this.required && !this.value);
    if (this.invalid) this.focus();
    return !this.invalid;
  }

  allowed(day) {
    const text = iso(day);
    return !(this.min && text < this.min.slice(0, 10)) && !(this.max && text > this.max.slice(0, 10));
  }

  pressed() {
    if (this.disabled) return;
    this.list.togglePopover({ source: this.field });
  }

  toggled(event) {
    this.open = event.newState === "open";
    if (!this.open) return;
    const start = this.day || parse(iso(new Date()));
    this.focused = start;
    this.shown = new Date(start.getFullYear(), start.getMonth(), 1);
    this.updateComplete.then(() => {
      if (!ANCHORED) this.place();
      this.renderRoot.querySelector(".day[tabindex='0']")?.focus();
    });
  }

  // Where the browser has no anchor positioning: under the field, or above it where there is no room.
  place() {
    const at = this.field.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = this.list;
    const left = at.left + width > innerWidth - 8 ? Math.max(8, at.right - width) : at.left;
    const top = at.bottom + 6 + height > innerHeight - 8 ? Math.max(8, at.top - 6 - height) : at.bottom + 6;
    Object.assign(this.list.style, { left: `${left}px`, top: `${top}px` });
  }

  choose(day) {
    if (day && !this.allowed(day)) return;
    this.value = !day ? "" : this.time ? `${iso(day)}T${this.clock || fiveMinutes()}` : iso(day);
    this.invalid = false;
    this.list.hidePopover();
    this.focus();
    told(this, "change");
  }

  // A time chosen: with the day chosen, or today. A time taken away leaves the one there was.
  timed(event) {
    event.stopPropagation();  // the day field says it itself, with its whole value
    const clock = event.target.value;
    if (!clock) {
      event.target.value = this.clock;
      return;
    }
    this.value = `${iso(this.day || new Date())}T${clock}`;
    this.invalid = false;
    told(this, "change");
  }

  // The keyboard moves in the month; the month turns with it.
  move(day) {
    this.focused = day;
    this.shown = new Date(day.getFullYear(), day.getMonth(), 1);
    this.updateComplete.then(() => this.renderRoot.querySelector(".day[tabindex='0']")?.focus());
  }

  keyed(event) {
    const at = this.focused;
    const weekday = (at.getDay() - FIRST + 7) % 7;
    const moves = { ArrowLeft: () => shifted(at, -1), ArrowRight: () => shifted(at, 1), ArrowUp: () => shifted(at, -7), ArrowDown: () => shifted(at, 7),
      PageUp: () => monthOn(at, -1), PageDown: () => monthOn(at, 1), Home: () => shifted(at, -weekday), End: () => shifted(at, 6 - weekday) };
    if (event.key in moves) {
      event.preventDefault();
      this.move(moves[event.key]());
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      this.choose(at);
    }
  }

  turn(months) {
    this.shown = new Date(this.shown.getFullYear(), this.shown.getMonth() + months, 1);
    this.focused = monthOn(this.focused, months);
  }

  // The years to choose from: a century back and a decade on, as far as min and max allow, and the one shown.
  years() {
    const now = new Date().getFullYear();
    const from = this.min ? Number(this.min.slice(0, 4)) : now - 100;
    const to = this.max ? Number(this.max.slice(0, 4)) : now + 10;
    return [...new Set([...Array.from({ length: to - from + 1 }, (_, n) => from + n), this.shown.getFullYear()])].sort((a, b) => a - b);
  }

  month() {
    const shown = this.shown;
    const words = new Intl.DateTimeFormat(language, { month: "long" });
    const start = shifted(shown, -((shown.getDay() - FIRST + 7) % 7));
    const days = Array.from({ length: 42 }, (_, n) => shifted(start, n));
    const names = days.slice(0, 7).map((day) => [new Intl.DateTimeFormat(language, { weekday: "narrow" }).format(day), new Intl.DateTimeFormat(language, { weekday: "long" }).format(day)]);
    const today = iso(new Date());
    const chosen = this.value;
    const focused = iso(this.focused);
    const long = new Intl.DateTimeFormat(language, { dateStyle: "full" });
    const before = new Date(shown.getFullYear(), shown.getMonth(), 0);
    const after = new Date(shown.getFullYear(), shown.getMonth() + 1, 1);
    return html`<div class="head"><b>${words.format(shown)}</b>
        <select aria-label=${`${this.label} · ${YEAR}`}
          @change=${(event) => { this.shown = new Date(Number(event.target.value), shown.getMonth(), 1); this.focused = new Date(Number(event.target.value), shown.getMonth(), Math.min(this.focused.getDate(), 28)); }}>
          ${this.years().map((year) => html`<option value=${year} ?selected=${year === shown.getFullYear()}>${year}</option>`)}</select>
        <button type="button" class="turn" aria-label=${words.format(before)} ?disabled=${!this.allowed(before)} @click=${() => this.turn(-1)}>${glyph("back")}</button>
        <button type="button" class="turn" aria-label=${words.format(after)} ?disabled=${!this.allowed(after)} @click=${() => this.turn(1)}>${glyph("chevron")}</button></div>
      <div class="grid" role="grid" aria-label=${words.format(shown)} @keydown=${this.keyed}>
        ${names.map(([short, whole]) => html`<abbr title=${whole} role="columnheader">${short}</abbr>`)}
        ${days.map((day) => {
          const text = iso(day);
          return html`<button type="button" role="gridcell" class="day ${day.getMonth() === shown.getMonth() ? "" : "out"} ${text === today ? "today" : ""}"
            tabindex=${text === focused ? "0" : "-1"} aria-selected=${text === chosen ? "true" : "false"} aria-label=${long.format(day)}
            ?disabled=${!this.allowed(day)} @click=${() => this.choose(day)}>${day.getDate()}</button>`;
        })}</div>
      <div class="foot"><button type="button" @click=${() => this.move(parse(today))}>${this.todayLabel}</button>
        ${this.optional ? html`<button type="button" @click=${() => this.choose(null)}>${this.noneLabel}</button>` : nothing}</div>`;
  }

  render() {
    const day = this.day;
    const words = day ? new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(day) : "";
    return html`<button type="button" class="field" aria-haspopup="dialog" aria-expanded=${this.open ? "true" : "false"} aria-label=${`${this.label}: ${words || "–"}`}
        aria-invalid=${this.invalid ? "true" : nothing} ?disabled=${this.disabled} @click=${this.pressed}>
        ${words ? html`<span>${words}</span>` : html`<span class="none">––</span>`}${glyph("calendar")}</button>
      ${this.time ? html`<ui-time label=${this.label} ?optional=${!this.clock} ?disabled=${this.disabled} .value=${this.clock} @change=${this.timed}></ui-time>` : nothing}
      <div popover="auto" role="dialog" aria-label=${this.label || nothing} @toggle=${this.toggled}>${this.open && this.shown ? this.month() : nothing}</div>`;
  }
}

if (!customElements.get("ui-date")) customElements.define("ui-date", UiDate);
