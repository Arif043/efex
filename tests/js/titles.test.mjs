// A title of a contract is a text or one per language (web/static/js/titles.js): a page always reads a text.
// Run: node --test tests/js/
import assert from "node:assert/strict";
import { test } from "node:test";
import { spokenIn } from "../../web/static/js/titles.js";

test("a title per language is read in the reader's, else in English, else in the first there is", () => {
  const title = { en: "Widget lab", de: "Widget-Labor" };
  assert.equal(spokenIn(title, "de"), "Widget-Labor");
  assert.equal(spokenIn(title, "tr"), "Widget lab");
  assert.equal(spokenIn({ de: "Labor" }, "tr"), "Labor");
});

test("a title is always a text, so a page can cut its first letter", () => {
  assert.equal(spokenIn("Notes", "de"), "Notes");
  for (const none of [undefined, null, "", {}]) assert.equal(spokenIn(none, "en"), "");
  assert.equal(spokenIn(12, "en"), "12");
  assert.equal(spokenIn({ en: "Lab" }, "en").slice(0, 1), "L");
});
