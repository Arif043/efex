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

// Bytes as [number, unit], as people read them.
export function measured(bytes) {
  const units = ["B", "kB", "MB", "GB"];
  const step = Math.min(units.length - 1, bytes < 1 ? 0 : Math.floor(Math.log10(bytes) / 3));
  return [bytes / 1000 ** step, units[step]];
}
