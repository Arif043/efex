// What the pages of the automations say at a glance (web/static/js/automation-figures.js).
import assert from "node:assert/strict";
import { test } from "node:test";
import { overall, ownRuns, seconds, standing } from "../../web/static/js/automation-figures.js";

// The newest first, as the workspace gives them.
const run = (automation, state, started = "2026-12-23T09:00:00", ended = "") => ({ automation, state, started, ended });

test("an automation stands as its last run ended, and a run that never began counts for nothing", () => {
  assert.equal(standing([]).kind, "none");
  assert.equal(standing([run("a", "skipped")]).kind, "none");
  assert.equal(standing([run("a", "done"), run("a", "failed")]).kind, "good");
  assert.equal(standing([run("a", "skipped"), run("a", "held"), run("a", "done")]).kind, "held");
  const stood = standing([run("a", "running"), run("a", "failed"), run("a", "done"), run("a", "done"), run("a", "skipped")]);
  assert.deepEqual([stood.kind, stood.done, stood.all, stood.open.length, stood.running.state], ["failed", 2, 3, 1, "running"]);
});

test("all automations together: those whose last run did not do its task are named, what an app ran is left out", () => {
  const automations = [{ name: "a" }, { name: "b", paused: true }, { name: "c" }];
  const runs = [run("shop:agent", "failed"), run("a", "done"), run("b", "held"), run("a", "failed"), run("b", "done")];
  assert.equal(ownRuns(runs).length, 4);
  const all = overall(automations, runs);
  assert.deepEqual([all.kind, all.done, all.all, all.paused], ["held", 2, 4, 1]);
  assert.deepEqual(all.troubled, [automations[1]]);
  assert.equal(overall(automations, [run("a", "done"), run("a", "failed")]).kind, "good");
  assert.equal(overall(automations, [run("c", "failed"), run("b", "held")]).kind, "failed");
  assert.equal(overall(automations, []).kind, "none");
});

test("how long a run took: nothing while it runs or when it took no time", () => {
  assert.equal(seconds(run("a", "done", "2026-12-23T09:00:00", "2026-12-23T09:03:20")), 200);
  assert.equal(seconds(run("a", "running")), 0);
  assert.equal(seconds(run("a", "skipped", "2026-12-23T09:00:00", "2026-12-23T09:00:00")), 0);
});
