// The drawings of the page of the backups: how much is safe as a ring, what every backup is made of as columns, and
// the days on which one was made as a calendar. What they show is worked out in backup-figures.js. A column is a
// button that opens its backup; every number of a drawing also stands in the list of the backups.
import { css, html, nothing, svg } from "../kit/vendor/lit.js";
import { OTHER, OWN, calendar, cut, measured, scale } from "./backup-figures.js";
import { language, t } from "./texts.js";

const number = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
const day = new Intl.DateTimeFormat(language, { day: "numeric", month: "short" });
const clock = new Intl.DateTimeFormat(language, { timeStyle: "short" });
const month = new Intl.DateTimeFormat(language, { month: "short" });
const whole = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
const long = new Intl.DateTimeFormat(language, { dateStyle: "full" });
const NAMED = 4;  // dates under the columns, at most

// Bytes as people read them.
export function amount(bytes) {
  const [value, unit] = measured(bytes);
  return `${number.format(value)} ${unit}`;
}

export const titled = (part) => (part.name === OWN ? t("Workspace") : part.name === OTHER ? t("Others") : part.title || part.name);
export const colour = (slot) => (slot ? `var(--part-${slot})` : "var(--part-other)");

// The colours of the parts were checked for eyes that see colours differently, on the ground of a card by day and by night.
export const chartStyles = css`
:host { --part-1: light-dark(#257de0, #338ced); --part-2: light-dark(#f47230, #e76624); --part-3: light-dark(#00b894, #00a888); --part-4: light-dark(#f2a600, #d28e05); --part-5: light-dark(#ee7fac, #e24d8b);
  --part-other: light-dark(#8e8e93, #8e8e93); --day-1: light-dark(#84b9f3, #1757ac); --day-2: light-dark(#257de0, #338ced); --day-3: light-dark(#0f4a96, #9dc8f7); }
.ring { position: relative; display: grid; place-items: center; width: 92px; aspect-ratio: 1; flex-shrink: 0; }
.ring svg { position: absolute; inset: 0; width: 100%; height: 100%; rotate: -90deg; fill: none; stroke-width: 9; }
.ring .track { stroke: var(--sunk); }
.ring .arc { stroke: var(--state); stroke-linecap: round; }
.ring b { font-size: 1.35rem; font-weight: 650; letter-spacing: -0.02em; }
.ring b small { font-size: 0.85rem; font-weight: 500; }
.columns { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0 10px; }
.lines { display: flex; flex-direction: column-reverse; justify-content: space-between; height: 170px; margin-block: -0.55em; font-size: 0.72rem; line-height: 1.1em; color: var(--muted); text-align: right; font-variant-numeric: tabular-nums; }
.plot { position: relative; display: flex; justify-content: space-around; height: 170px; background: repeating-linear-gradient(to top, var(--line) 0 1px, transparent 1px calc(100% / var(--steps))); border-top: 1px solid var(--line); }
.column { position: relative; flex: 1 1 0; max-width: 64px; min-width: 0; height: 100%; display: flex; flex-direction: column-reverse; align-items: center; padding: 0; border: 0; background: none; font: inherit; color: inherit; cursor: pointer; }
.column i { display: block; width: min(24px, 68%); box-sizing: border-box; background: var(--fill-part) content-box; }
.column i + i { padding-bottom: 2px; }
.column i:last-of-type { border-radius: 4px 4px 0 0; }
.column::before { content: ""; position: absolute; inset: 0 2px; border-radius: 8px; background: transparent; }
.column[aria-expanded="true"]::before { background: var(--sunk); }
.column i { position: relative; }
.dates { grid-column: 2; display: flex; justify-content: space-around; margin-top: 6px; font-size: 0.72rem; color: var(--muted); }
.dates span { flex: 1 1 0; max-width: 64px; min-width: 0; display: flex; justify-content: center; white-space: nowrap; }
.dates span:last-child { justify-content: flex-end; }
.tip { position: absolute; z-index: 3; bottom: calc(100% - 40px); left: 50%; display: none; gap: 4px; min-width: 206px; padding: 10px 12px; border-radius: 12px; background: var(--material); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
  box-shadow: var(--shadow), 0 0 0 0.5px var(--line); font-size: 0.8rem; text-align: left; pointer-events: none; }
.late .tip { left: auto; right: 50%; }
.tip strong { font-size: 0.95rem; }
.tip > span { display: grid; grid-template-columns: 10px minmax(0, 1fr) auto; align-items: center; gap: 7px; }
.tip > span::before { content: ""; height: 3px; border-radius: 2px; background: var(--fill-part); }
.tip em { font-style: normal; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.column:focus-visible .tip { display: grid; }
@media (hover: hover) { .column:hover .tip { display: grid; } .column:hover i { filter: brightness(1.12); } .column:hover::before { background: var(--sunk); } }
.legend { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 0.8rem; color: var(--muted); }
.legend span { display: inline-flex; align-items: center; gap: 6px; }
.legend span::before { content: ""; width: 10px; height: 10px; border-radius: 3px; background: var(--fill-part); }
.weeks { display: grid; grid-auto-flow: column; grid-template-rows: auto repeat(7, 1fr); grid-auto-columns: minmax(0, 1fr); gap: 3px; }
.weeks small { height: 1.5em; white-space: nowrap; font-size: 0.72rem; }
.weeks i { aspect-ratio: 1; border-radius: 28%; background: var(--sunk); }
.weeks .one { background: var(--day-1); } .weeks .two { background: var(--day-2); } .weeks .more { background: var(--day-3); }
.weeks .ahead { visibility: hidden; }
.weeks .today { box-shadow: 0 0 0 1.5px var(--ink); }
.key { display: flex; align-items: center; gap: 4px; font-size: 0.76rem; color: var(--muted); }
.key i { width: 11px; height: 11px; border-radius: 3px; background: var(--sunk); }
.key i:first-of-type { margin-left: 4px; } .key i:last-of-type { margin-right: 4px; }
.key .one { background: var(--day-1); } .key .two { background: var(--day-2); } .key .more { background: var(--day-3); }
@media (prefers-reduced-motion: no-preference) {
  .column i { transform-origin: bottom; animation: rise 500ms cubic-bezier(0.2, 0.9, 0.3, 1) backwards; }
  .ring .arc { transition: stroke-dashoffset 700ms cubic-bezier(0.2, 0.9, 0.3, 1); }
  @keyframes rise { from { translate: 0 24px; opacity: 0; } }
}`;

// How many of the workspace and its apps have a copy.
export function ring(saved, all) {
  const round = 2 * Math.PI * 43, share = all ? saved / all : 0;
  return html`<div class="ring" role="img" aria-label=${t("{n} of {all} saved").replace("{n}", saved).replace("{all}", all)}>
    <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="43"></circle>
      ${share ? svg`<circle class="arc" cx="50" cy="50" r="43" stroke-dasharray=${round} stroke-dashoffset=${round * (1 - share)}></circle>` : nothing}</svg>
    <b aria-hidden="true">${saved}<small>/${all}</small></b></div>`;
}

// The dates under the columns: a few of them, and the time instead where all are of one day.
function dates(shown) {
  const words = shown.map((made) => day.format(new Date(made.made)));
  const said = words.every((word) => word === words[0]) && shown.length > 1 ? shown.map((made) => clock.format(new Date(made.made))) : words;
  const step = Math.ceil(shown.length / NAMED);
  return said.map((word, at) => ((shown.length - 1 - at) % step === 0 ? word : ""));
}

// What each backup is made of. shown: the backups, the oldest first. open: the id of the one that is open.
export function columns(shown, parts, open, choose) {
  const cuts = shown.map((made) => cut(made, parts));
  const sums = cuts.map((pieces) => pieces.reduce((sum, piece) => sum + piece.bytes, 0));
  const lines = scale(Math.max(...sums)), top = lines.at(-1);
  const column = (made, at) => {
    const when = whole.format(new Date(made.made));
    return html`<button type="button" class="column ${at >= shown.length / 2 ? "late" : ""}" aria-expanded=${made.id === open ? "true" : "false"} @click=${() => choose(made.id)}
      aria-label=${`${when}: ${amount(sums[at])}. ${cuts[at].map((piece) => `${titled(piece)} ${amount(piece.bytes)}`).join(", ")}`}>
      ${cuts[at].map((piece) => html`<i style="height: ${(piece.bytes / top) * 100}%; --fill-part: ${colour(piece.slot)}"></i>`)}
      <span class="tip"><strong>${amount(sums[at])}</strong><small>${when}</small>${[...cuts[at]].reverse().map((piece) => html`<span style="--fill-part: ${colour(piece.slot)}"><em>${titled(piece)}</em>${amount(piece.bytes)}</span>`)}</span></button>`;
  };
  return html`<div class="columns"><div class="lines" aria-hidden="true">${lines.map((line) => html`<span>${line ? amount(line) : "0"}</span>`)}</div>
      <div class="plot" style="--steps: ${lines.length - 1}">${shown.map(column)}</div>
      <div class="dates" aria-hidden="true">${dates(shown).map((word) => html`<span>${word}</span>`)}</div></div>
    ${parts.length > 1 ? html`<div class="legend">${parts.map((part) => html`<span style="--fill-part: ${colour(part.slot)}">${titled(part)}</span>`)}</div>` : nothing}`;
}

const shade = (count) => ["", "one", "two"][count] ?? "more";

// The days of the last weeks, darker where more backups were made. A gap is what one looks for here.
export function days(backups, weeks) {
  const shown = calendar(backups, weeks);
  const today = new Date().toDateString();
  const made = shown.flat().filter((one) => one.count).length;
  const named = (week, at) => { const first = week[0].date; return at === 0 || first.getMonth() !== shown[at - 1][0].date.getMonth() ? first : null; };
  // the first month is left out where the next begins right beside it
  const label = (week, at) => { const first = named(week, at); return first && !(at === 0 && shown[1] && named(shown[1], 1)) && !(at === 0 && shown[2] && named(shown[2], 2)) ? month.format(first) : ""; };
  return html`<div class="weeks" role="img" aria-label=${t("Backups on {n} days in the last {weeks} weeks").replace("{n}", made).replace("{weeks}", weeks)}>
      ${shown.map((week, at) => html`<small>${label(week, at)}</small>${week.map((one) => html`<i class="${shade(one.count)} ${one.ahead ? "ahead" : ""} ${one.date.toDateString() === today ? "today" : ""}"
        title=${`${long.format(one.date)}: ${one.count || t("no backup")}`}></i>`)}`)}</div>
    <div class="key" aria-hidden="true">${t("None")}<i></i><i class="one"></i><i class="two"></i><i class="more"></i>${t("3 or more a day")}</div>`;
}
