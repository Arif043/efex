// What the page of the backups hands to the drawings of the design system (ui/charts.js): the words of its parts,
// bytes as people read them, and the backups as columns. What they show is worked out in backup-figures.js; every
// number of a drawing also stands in the list of the backups.
import { OTHER, OWN, cut, measured } from "./backup-figures.js";
import { language, t } from "./texts.js";

const number = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
const day = new Intl.DateTimeFormat(language, { day: "numeric", month: "short" });
const clock = new Intl.DateTimeFormat(language, { timeStyle: "short" });
const whole = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
const NAMED = 4;  // dates under the columns, at most

// Bytes as people read them.
export function amount(bytes) {
  const [value, unit] = measured(bytes);
  return `${number.format(value)} ${unit}`;
}

export const titled = (part) => (part.name === OWN ? t("Workspace") : part.name === OTHER ? t("Others") : part.title || part.name);

// The parts as the series of a drawing, from the bottom up; the others together are its rest.
export const seriesOf = (parts) => parts.map((part) => ({ name: part.name, title: titled(part), rest: part.name === OTHER }));

// The dates under the columns: a few of them, and the time instead where all are of one day.
function dates(shown) {
  const words = shown.map((made) => day.format(new Date(made.made)));
  const said = words.every((word) => word === words[0]) && shown.length > 1 ? shown.map((made) => clock.format(new Date(made.made))) : words;
  const step = Math.ceil(shown.length / NAMED);
  return said.map((word, at) => ((shown.length - 1 - at) % step === 0 ? word : ""));
}

// The backups as columns of what each is made of. shown: the backups, the oldest first.
export function columnsOf(shown, parts) {
  const under = dates(shown);
  return shown.map((made, at) => ({ id: made.id, label: under[at], title: whole.format(new Date(made.made)),
    values: Object.fromEntries(cut(made, parts).map((piece) => [piece.name, piece.bytes])) }));
}
