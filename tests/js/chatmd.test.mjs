// What the chat makes of the Markdown an agent writes. Run: node --test tests/js/
import assert from "node:assert/strict";
import { test } from "node:test";
import { blocks, spans } from "../../host/agents/web/md.js";

const only = (text) => { const found = blocks(text); assert.equal(found.length, 1); return found[0]; };

test("a table has its head, its rows and the side its columns lean to", () => {
  const table = only("| Nr. | Title | Open |\n|---:|---|:-:|\n| 23 | E-invoice | – |\n| 24 | What an app costs | a \\| b |");
  assert.deepEqual(table, { type: "table", head: ["Nr.", "Title", "Open"], align: ["right", "", "center"],
    rows: [["23", "E-invoice", "–"], ["24", "What an app costs", "a | b"]] });
});

test("a line with a bar is no table without the line of dashes below it", () => {
  assert.equal(only("yes | no").type, "p");
  assert.deepEqual(blocks("yes | no\n---").map((block) => block.type), ["p", "rule"]);
});

test("text around a table stays text", () => {
  assert.deepEqual(blocks("Before\n| a | b |\n|---|---|\n| 1 | 2 |\n\nAfter").map((block) => block.type), ["p", "table", "p"]);
});

test("a list holds the lists below its items and the lines that go on with one", () => {
  const list = only("1. one\n   goes on\n   - inner\n   - other\n\n2. two");
  assert.equal(list.ordered, true);
  assert.deepEqual(list.items.map((item) => item.text), ["one\ngoes on", "two"]);
  assert.deepEqual(list.items[0].lists[0].items.map((item) => item.text), ["inner", "other"]);
});

test("a numbered list begins where it says, and bullets after numbers are a list of their own", () => {
  assert.equal(only("3. three\n4. four").start, 3);
  assert.deepEqual(blocks("1. a\n- b").map((block) => block.ordered), [true, false]);
});

test("headings, quotes, rules and code", () => {
  assert.deepEqual(blocks("## Head\n> said\n> **so**\n\n---\n```js\na | b\n# no\n```").map((block) => block.type), ["heading", "quote", "rule", "code"]);
  assert.deepEqual(only("### Deep ###"), { type: "heading", level: 3, text: "Deep" });
  assert.equal(only("```\n| a |\n|---|\n```").text, "| a |\n|---|");
});

test("bold, italic, struck words and code in a line", () => {
  assert.deepEqual(spans("**a** *b* _c_ ~~d~~ `e*f*`").filter((part) => part !== " ").map((part) => part.type), ["strong", "em", "em", "strike", "code"]);
  assert.deepEqual(spans("2 * 3 * 4 and snake_case_name"), ["2 * 3 * 4 and snake_case_name"]);
  assert.deepEqual(spans("**bold `code`**"), [{ type: "strong", children: ["bold ", { type: "code", text: "code" }] }]);
});

test("a link leads to the web or to mail and nowhere else", () => {
  assert.deepEqual(spans("[a **b**](https://example.com)"), [{ type: "link", href: "https://example.com", children: ["a ", { type: "strong", children: ["b"] }] }]);
  assert.deepEqual(spans("[x](javascript:alert)"), ["[x](javascript:alert)"]);
  assert.deepEqual(spans("see https://example.com/a_b."), ["see ", { type: "link", href: "https://example.com/a_b", children: ["https://example.com/a_b"] }, "."]);
});

test("a link to a note stays as it is written", () => assert.deepEqual(spans("see [[A note]]"), ["see [[A note]]"]));
