// The drawings: each is several paths of Lucide put into one. Run: node --test tests/js/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const FILES = ["host/agents/web/icons.js", "host/web/ui/icons.js", "web/static/js/icons.js"];

// A path that began with "m" stood at that place of the drawing. Behind another one the same "m" counts from where
// that one ended, and the cross to close becomes a single stroke: such a part has to begin with "M".
test("no part of a drawing begins where the part before it ended", () => {
  for (const file of FILES) {
    const text = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
    assert.deepEqual([...text.matchAll(/(\w+): "[^"]*[\dz] m[^"]*"/g)].map(([, name]) => `${file}: ${name}`), []);
  }
});
