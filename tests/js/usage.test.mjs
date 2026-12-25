// What the pages say of the tokens the agents used (web/static/js/usage-figures.js) and of the last day
// (automation-figures.js, lately). Run: node --test tests/js/
import assert from "node:assert/strict";
import { test } from "node:test";
import { lately } from "../../web/static/js/automation-figures.js";
import { daily, limits, summed } from "../../web/static/js/usage-figures.js";

test("a day nothing was used on is a day too, also across the end of a month", () => {
  const shown = daily([{ day: "2026-02-28", tokens: 5, usd: 0.5 }], "2026-03-01", 3);
  assert.deepEqual(shown, [{ day: "2026-02-27", tokens: 0, usd: null }, { day: "2026-02-28", tokens: 5, usd: 0.5 }, { day: "2026-03-01", tokens: 0, usd: null }]);
});

test("a sum has a price as soon as one of its rows has one, and none if none has", () => {
  assert.deepEqual(summed([{ tokens: 2, cached: 1, usd: null }, { tokens: 3, usd: 0.25 }]), { tokens: 5, cached: 1, usd: 0.25 });
  assert.equal(summed([{ tokens: 2, usd: null }]).usd, null);
});

test("a limit set at the terminal stands among those to choose from", () => {
  assert.deepEqual(limits(3e6).slice(0, 5), [0, 1e6, 2e6, 3e6, 5e6]);
  assert.equal(limits(1e6).length, limits(0).length);
});

test("the last day holds what began in it, what an app had done as well, and nothing that was skipped", () => {
  const now = new Date("2026-12-26T08:00:00");
  const run = (state, started, more = {}) => ({ automation: "a", state, started, ...more });
  const day = lately([run("done", "2026-12-26T03:00:00", { tokens: 10 }), run("held", "2026-12-26T02:00:00"), run("done", "2026-12-25T23:00:00", { automation: "crm:agent" }),
    run("skipped", "2026-12-26T01:00:00"), run("failed", "2026-12-25T07:59:00")], now);
  assert.deepEqual([day.runs.length, day.done, day.open, day.tokens], [3, 2, 1, 10]);
});
