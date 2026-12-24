// What the list of kept chats says of them: their days, when each was last used, how it stands.
// Run: node --test tests/js/
import assert from "node:assert/strict";
import { test } from "node:test";
import { days, stand, when } from "../../host/agents/web/listed.js";

const NOW = new Date(2026, 11, 24, 9, 30);  // a Thursday morning
const at = (day, hour = 12) => new Date(2026, 11, day, hour, 5).toISOString();

test("chats stand under the day they were last used, and a day without one is left out", () => {
  const chats = [["a", at(24, 1)], ["b", at(23, 23)], ["c", at(22)], ["d", at(18)], ["e", at(17)], ["f", at(1)]].map(([id, changed]) => ({ id, changed }));
  assert.deepEqual(days(chats, NOW).map((group) => [group.name, group.chats.map((kept) => kept.id).join("")]),
    [["Today", "a"], ["Yesterday", "b"], ["Last 7 days", "cd"], ["Earlier", "ef"]]);
  assert.deepEqual(days(chats.slice(2, 3), NOW).map((group) => group.name), ["Last 7 days"]);
  assert.deepEqual(days([], NOW), []);
});

test("when a chat was used is said as short as its day allows", () => {
  const said = (changed, named) => when(changed, "de-DE", NOW, named);
  assert.equal(said(at(24, 1)), "01:05");
  assert.equal(said(at(23, 23)), "Gestern, 23:05");
  assert.equal(said(at(23, 23), false), "23:05");  // under a heading that says the day
  assert.equal(said(at(21)), "Mo, 12:05");
  assert.equal(said(at(1)), "01.12.2026");
  assert.equal(when(at(23, 23), "en-GB", NOW), "Yesterday, 23:05");
});

test("a chat that waits comes before one that works, and a failure shows only when nothing is coming", () => {
  const stands = [[{ state: "waiting", running: true }], [{ state: "working", running: true }], [{ state: "" }, true], [{ state: "failed" }, true], [{ state: "failed" }], [{ state: "" }], [{}]];
  assert.deepEqual(stands.map(([kept, live]) => stand(kept, live)), ["waiting", "working", "working", "working", "failed", "", ""]);
});
