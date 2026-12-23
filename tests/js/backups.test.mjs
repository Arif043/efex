// What the page of the backups says and draws (web/static/js/backup-figures.js), and what the drawings of the design
// system work out for it (host/web/ui/figures.js).
import assert from "node:assert/strict";
import { test } from "node:test";
import { OTHER, OWN, cut, measured, series, standing } from "../../web/static/js/backup-figures.js";
import { calendar, scale } from "../../host/web/ui/figures.js";

const NOW = new Date(2026, 11, 23, 12);
const part = (name, bytes, state = "saved") => ({ name, title: name.toUpperCase(), state, bytes, error: state === "failed" ? "locked" : "" });
const made = (at, apps, own = 10) => ({ id: at, made: at, bytes: 0, workspace: { state: own ? "saved" : "none", error: "", bytes: own }, apps });
const app = (name, backs = true) => ({ name, title: name.toUpperCase(), backs });

test("how safe the data is: the worst that is true is said", () => {
  const kind = (backups, apps = [app("a")]) => standing({ backups, apps }, NOW).kind;
  assert.equal(kind([]), "none");
  assert.equal(kind([made("2026-12-23T10:00:00", [part("a", 5)])]), "good");
  assert.equal(kind([made("2026-12-16T10:00:00", [part("a", 5)])]), "good");
  assert.equal(kind([made("2026-12-15T10:00:00", [part("a", 5)])]), "old");
  assert.equal(kind([made("2026-12-23T10:00:00", [part("a", 0, "failed")])]), "failed");
  assert.equal(kind([made("2026-12-23T10:00:00", [part("a", 5), part("b", 0, "none")])], [app("a"), app("b", false)]), "part");
});

test("a copy from an earlier backup counts, one of an app that is gone does not", () => {
  const found = standing({ backups: [made("2026-12-23T10:00:00", [part("a", 5)], 0), made("2026-12-22T10:00:00", [part("gone", 5)])], apps: [app("a"), app("b")] }, NOW);
  assert.deepEqual([found.saved, found.all, found.days], [2, 3, 0]);
});

test("the colour of a part follows the part, not its size, and the smallest of many become one", () => {
  const apps = ["a", "b", "c", "d", "e", "f"].map((name) => app(name));
  const backup = made("2026-12-23T10:00:00", [part("a", 1), part("b", 60), part("c", 50), part("d", 40), part("e", 30), part("f", 2)]);
  const parts = series([backup], apps);
  assert.deepEqual(parts.map((one) => [one.name, one.slot]), [[OWN, 1], ["b", 2], ["c", 3], ["d", 4], ["e", 5], [OTHER, 0]]);
  assert.equal(cut(backup, parts).at(-1).bytes, 3);
  assert.equal(cut(backup, parts).reduce((sum, one) => sum + one.bytes, 0), 193);
});

test("a scale ends above the largest value at a round number", () => {
  assert.deepEqual(scale(9), [0, 5, 10]);
  assert.deepEqual(scale(2_300_000), [0, 1_000_000, 2_000_000, 3_000_000]);
  assert.deepEqual(scale(15_700_000).at(-1), 20_000_000);
  assert.deepEqual(scale(0), [0, 1]);
});

test("the calendar begins on a Monday, ends in this week and counts by the day", () => {
  const weeks = calendar(["2026-12-22T08:00:00", new Date(2026, 11, 22, 9)], 14, NOW);
  assert.deepEqual([weeks.length, weeks[0][0].date.getDay(), weeks[13][1].count, weeks[13][2].ahead, weeks[13][3].ahead], [14, 1, 2, false, true]);
});

test("bytes are read in thousands", () => {
  assert.deepEqual([measured(0), measured(999), measured(1500), measured(2_500_000)], [[0, "B"], [999, "B"], [1.5, "kB"], [2.5, "MB"]]);
});
