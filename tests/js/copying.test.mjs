// A text reaches the clipboard also where the browser has no navigator.clipboard: over plain HTTP in the own network.
// Run: node --test tests/js/
import assert from "node:assert/strict";
import { test } from "node:test";
import { copied } from "../../host/web/ui/copying.js";

function page(answer) {
  const seen = { fields: 0, focused: false, text: "" };
  const field = { style: {}, select() { seen.text = this.value; }, remove() { seen.fields -= 1; } };
  return { seen, activeElement: { focus: () => { seen.focused = true; } }, createElement: () => field,
    body: { append: () => { seen.fields += 1; } }, execCommand: () => answer() };
}

test("with a clipboard the browser is asked, and a refusal is said", async () => {
  assert.equal(await copied("a", { writeText: async () => {} }), true);
  assert.equal(await copied("a", { writeText: async () => { throw new Error("no"); } }), false);
});

test("without one the text is copied the older way, and nothing of it stays in the page", async () => {
  for (const [answer, wanted] of [[() => true, true], [() => false, false], [() => { throw new Error("no"); }, false]]) {
    const at = page(answer);
    assert.equal(await copied("[[Title]]", null, at), wanted);
    assert.deepEqual(at.seen, { fields: 0, focused: true, text: "[[Title]]" });
  }
});
