// What the pages of the automations say at a glance, worked out of the runs the workspace gives (lib/inbox_commands.py,
// view_inbox), the newest first: how an automation stands, and how all of them do. Nothing here draws.
export const OPEN = ["held", "failed", "stopped"];  // how a run ends that did not do its task
const COUNTED = ["done", ...OPEN];  // a run that began and ended; one that was skipped never began

// The runs automations started. What an app had its own agent do is named "<app>:<agent>" and stands with the app.
export const ownRuns = (runs) => runs.filter((run) => !run.automation.includes(":"));

const DAY_MS = 24 * 60 * 60 * 1000;

// What ran in the last 24 hours, also what the apps had their own agents do: done and open are those that ended so,
// runs all of them that began, the newest first.
export function lately(runs, now = new Date()) {
  const fresh = runs.filter((run) => run.state !== "skipped" && now - new Date(run.started) < DAY_MS);
  return { runs: fresh, done: fresh.filter((run) => run.state === "done").length, open: fresh.filter((run) => OPEN.includes(run.state)).length,
    tokens: fresh.reduce((all, run) => all + (run.tokens || 0), 0) };
}

// How these runs stand. last: the newest that ended, done of all: how many of the ended ones did their task, open:
// those that did not, running: one that is at work now. kind: "none" (none ended yet), "good" (the last one did its
// task), else how the last one ended: "held", "failed" or "stopped".
export function standing(runs) {
  const ended = runs.filter((run) => COUNTED.includes(run.state));
  const last = ended[0] || null;
  return { kind: !last ? "none" : last.state === "done" ? "good" : last.state, last, done: ended.filter((run) => run.state === "done").length, all: ended.length,
    open: ended.filter((run) => OPEN.includes(run.state)), running: runs.find((run) => run.state === "running") || null };
}

// How all automations do together: the runs of all of them, and troubled: the automations whose last run did not do
// its task, as the workspace lists them. kind: "none", "good", "failed" if one of those failed, else "held".
export function overall(automations, runs) {
  const all = standing(ownRuns(runs));
  const each = automations.map((entry) => ({ entry, ...standing(runs.filter((run) => run.automation === entry.name)) }));
  const troubled = each.filter((one) => OPEN.includes(one.kind));
  const kind = all.kind === "none" ? "none" : !troubled.length ? "good" : troubled.some((one) => one.kind === "failed") ? "failed" : "held";
  return { ...all, kind, troubled: troubled.map((one) => one.entry), paused: automations.filter((entry) => entry.paused).length };
}

// How long a run took, in seconds; nothing for one that has not ended or took no time.
export function seconds(run) {
  const took = run.ended ? Math.round((new Date(run.ended) - new Date(run.started)) / 1000) : 0;
  return took > 0 ? took : 0;
}
