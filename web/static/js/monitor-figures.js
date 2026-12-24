// What the page "Activity Monitor" shows, worked out of what the host says runs (host/processes.py, listed): every
// process as one row, what all of them take together, and what can be done with each. Nothing here draws.
export const HOST = "host", WORKER = "worker", AGENT = "agent";

// Every process as a row, the host itself first, then the apps as the host lists them. A row is the process as the
// host gives it, with `key` (what it is, also after the next look) and `app` ({ prefix, name, title }; null for the host).
export function rowsOf(shown) {
  const { all, ...own } = shown.host;
  const host = { ...own, key: HOST, kind: HOST, state: "running", app: null };
  const of = (app) => app.processes.map((one) => ({ ...one, app: { prefix: app.prefix, name: app.name, title: app.title },
    key: [app.prefix, one.kind, one.name || "", one.helper || "", one.chat || ""].join("|") }));
  return [host, ...shown.apps.flatMap(of)];
}

// What everything takes together: the host with all it started. share: how much of the whole processor that is,
// from 0 to 1 (a process on one core of four is a quarter). background: the processes of the apps that run.
export function totals(shown) {
  const { cpu = 0, memory = 0, processes = 0 } = shown.host.all || {};
  const background = shown.apps.flatMap((app) => app.processes).filter((one) => one.pid).length;
  return { cpu, memory, processes, background, share: Math.max(0, Math.min(1, cpu / (100 * (shown.cores || 1)))) };
}

// What an administrator can do with a row, the first one the nearest at hand: a worker that runs is started anew
// or stopped, one that does not run is started; an agent is ended. The host itself is left alone.
export function actionsOf(row) {
  if (row.kind === WORKER) return row.state === "running" ? ["restart", "stop"] : ["start"];
  return row.kind === AGENT ? ["end"] : [];
}

// A row as the host is told of it (POST /processes/stop, /processes/start): a worker by the name its app gives it,
// an agent by its chat and the helper it is.
export const named = (row) => ({ app: row.app.prefix, kind: row.kind, name: row.name || "", chat: row.chat || "", helper: row.helper || "" });

// The runs that wait for an agent of their app, as [{ name, title, waiting }]: an app does one at a time.
export const waiting = (shown) => shown.apps.filter((app) => app.waiting).map(({ name, title, waiting: count }) => ({ name, title, waiting: count }));
