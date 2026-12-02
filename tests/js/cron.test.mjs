// A schedule as people choose it and read it: the common ones in words, every other expression as written.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cronOf, described } from "../../web/static/js/cron.js";

const t = (text) => text;

test("a choice becomes a cron expression", () => {
  assert.equal(cronOf({ preset: "hourly" }), "0 * * * *");
  assert.equal(cronOf({ preset: "daily", time: "08:05" }), "5 8 * * *");
  assert.equal(cronOf({ preset: "weekdays", time: "09:00" }), "0 9 * * 1-5");
  assert.equal(cronOf({ preset: "weekly", time: "17:30", day: "0" }), "30 17 * * 0");
  assert.equal(cronOf({ preset: "custom", custom: "  */15  8-17 * * 1-5 " }), "*/15 8-17 * * 1-5");
});

test("the common schedules are read back as words", () => {
  assert.equal(described("0 * * * *", t), "Hourly");
  assert.equal(described("5 8 * * *", t), "Daily 08:05");
  assert.equal(described("0 9 * * 1-5", t), "Weekdays 09:00");
  assert.equal(described("0 8 * * 1,5", t), "mo, fr 08:00");
  assert.equal(described("*/30 * * * *", t), "every 30 min");
  assert.equal(described("0 */2 * * *", t), "every 2 h");
});

test("any other expression is shown as it is written", () => {
  for (const cron of ["0 12 1 * *", "*/15 8-17 * * 1-5", "0 9,13 * * *", "0 8-17/2 * * 0"]) assert.equal(described(cron, t), cron);
});
