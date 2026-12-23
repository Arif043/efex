// What the page of the backups says and draws, worked out of the list the workspace gives (lib/backup_commands.py,
// view): how safe the data is, what each backup is made of, and on which days one was made. Nothing here draws.
export const OWN = "";  // the part of a backup that efex itself keeps: no app is called so
export const OTHER = "*";
const DAY = 86_400_000;
const FRESH = 7;  // days: after that a backup is called old
const COLOURED = 5;  // parts with a colour of their own; the rest is drawn as one

const midnight = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
export const daysBetween = (from, to) => Math.round((midnight(to) - midnight(from)) / DAY);

// Every part of a backup, the workspace's own first, as { name, title, state, bytes, error }. title: "" for its own.
export const partsOf = (made) => [...(made.workspace.state === "none" ? [] : [{ ...made.workspace, name: OWN, title: "" }]), ...made.apps];

// How safe the data is. kind: "none" (no backup), "failed" (something was not saved the last time), "old", "part" (an
// app cannot be saved) or "good". saved, all: how many of the workspace and its apps have a copy, of how many.
export function standing({ backups, apps }, now = new Date()) {
  const copied = new Set(backups.flatMap(partsOf).filter((part) => part.state === "saved").map((part) => part.name));
  const here = [OWN, ...apps.map((app) => app.name)];
  const without = apps.filter((app) => !app.backs);
  const last = backups[0] || null;
  const failed = last ? partsOf(last).filter((part) => part.state === "failed") : [];
  const days = last ? daysBetween(new Date(last.made), now) : 0;
  const saved = here.filter((name) => copied.has(name)).length;
  const kind = !last ? "none" : failed.length ? "failed" : days > FRESH ? "old" : saved < here.length ? "part" : "good";
  return { kind, last, days, failed, without, saved, all: here.length };
}

// The parts that get a colour, in an order that does not change with their size: the workspace's own, the apps as they
// lie here, then apps that are gone. With too many the smallest become one, OTHER.
export function series(backups, apps) {
  const bytes = new Map(), titles = new Map(apps.map((app) => [app.name, app.title]));
  for (const part of backups.flatMap(partsOf).filter((one) => one.state === "saved")) {
    bytes.set(part.name, (bytes.get(part.name) || 0) + part.bytes);
    if (!titles.has(part.name)) titles.set(part.name, part.title || part.name);
  }
  const names = [...new Set([OWN, ...titles.keys()])].filter((name) => bytes.has(name));
  const own = names.length > COLOURED ? new Set([...names].sort((a, b) => bytes.get(b) - bytes.get(a)).slice(0, COLOURED)) : new Set(names);
  const shown = names.filter((name) => own.has(name)).map((name, at) => ({ name, title: name === OWN ? "" : titles.get(name), slot: at + 1 }));
  return own.size < names.length ? [...shown, { name: OTHER, title: "", slot: 0 }] : shown;
}

// One backup cut into those parts, from the bottom up: [{ ...series, bytes }], without the empty ones.
export function cut(made, parts) {
  const known = new Set(parts.map((part) => part.name));
  const sums = new Map();
  for (const part of partsOf(made).filter((one) => one.state === "saved")) {
    const name = known.has(part.name) ? part.name : OTHER;
    sums.set(name, (sums.get(name) || 0) + part.bytes);
  }
  return parts.filter((part) => sums.get(part.name)).map((part) => ({ ...part, bytes: sums.get(part.name) }));
}

// The lines of a scale from nothing to above the largest value: two to five steps, at round numbers.
export function scale(most) {
  if (!(most > 0)) return [0, 1];
  const rough = most / 4, ten = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((times) => times * ten).find((size) => size >= rough);
  return Array.from({ length: Math.ceil(most / step) + 1 }, (_, at) => at * step);
}

// The last weeks as columns of seven days from Monday on: { date, count, ahead }. ahead: a day still to come.
export function calendar(backups, weeks, now = new Date()) {
  const counts = new Map();
  for (const made of backups) {
    const day = midnight(new Date(made.made)).getTime();
    counts.set(day, (counts.get(day) || 0) + 1);
  }
  const today = midnight(now);
  const first = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) - 7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, week) => Array.from({ length: 7 }, (__, day) => {
    const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + week * 7 + day);
    return { date, count: counts.get(date.getTime()) || 0, ahead: date > today };
  }));
}

// Bytes as [number, unit], as people read them.
export function measured(bytes) {
  const units = ["B", "kB", "MB", "GB"];
  const step = Math.min(units.length - 1, bytes < 1 ? 0 : Math.floor(Math.log10(bytes) / 3));
  return [bytes / 1000 ** step, units[step]];
}
