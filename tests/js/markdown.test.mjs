// What the reader of notes makes of Markdown. Run: node --test tests/js/
import assert from "node:assert/strict";
import { test } from "node:test";
import { parse } from "../../web/static/js/notes/md-blocks.js";
import { inline } from "../../web/static/js/notes/md-inline.js";

const only = (text) => { const blocks = parse(text); assert.equal(blocks.length, 1); return blocks[0]; };

test("plain words stay one string", () => assert.deepEqual(inline("2 * 3 * 4 and snake_case_name"), ["2 * 3 * 4 and snake_case_name"]));

test("bold, italic with star and underscore, struck and marked words", () => {
  assert.deepEqual(inline("**a** *b* _c_ ~~d~~ ==e==").filter((part) => part !== " ").map((part) => part.type), ["strong", "em", "em", "strike", "mark"]);
});

test("formats lie inside each other", () => {
  assert.deepEqual(inline("**bold with *italic* inside**"), [{ type: "strong", children: ["bold with ", { type: "em", children: ["italic"] }, " inside"] }]);
  assert.deepEqual(inline("***both***"), [{ type: "strong", children: [{ type: "em", children: ["both"] }] }]);
});

test("a link holds formatted words and only leads to the web or to mail", () => {
  assert.deepEqual(inline("[a **b**](https://example.com)"), [{ type: "link", href: "https://example.com", children: ["a ", { type: "strong", children: ["b"] }] }]);
  assert.deepEqual(inline("[x](javascript:alert(1))"), ["[x](javascript:alert(1))"]);
});

test("a bare address is a link without the full stop behind it", () => {
  assert.deepEqual(inline("see https://example.com/a."), ["see ", { type: "link", href: "https://example.com/a", children: ["https://example.com/a"] }, "."]);
});

test("links to notes, embedded notes, pictures, footnote marks and tags", () => {
  assert.deepEqual(inline("[[A  note#part|shown]]"), [{ type: "wiki", title: "A note", label: "shown" }]);
  assert.deepEqual(inline("![[A note]]"), [{ type: "embed", title: "A note", label: "A note" }]);
  assert.deepEqual(inline("![alt](https://example.com/p.png)"), [{ type: "image", alt: "alt", src: "https://example.com/p.png" }]);
  assert.deepEqual(inline("said[^1]"), ["said", { type: "footref", id: "1" }]);
  assert.deepEqual(inline("a #tag/sub and C# and #1"), ["a ", { type: "tag", name: "tag/sub" }, " and C# and #1"]);
});

test("code keeps what stands in it, and a backslash takes the meaning from a sign", () => {
  assert.deepEqual(inline("`**not bold**`"), [{ type: "code", text: "**not bold**" }]);
  assert.deepEqual(inline("\\*not italic\\*"), ["*not italic*"]);
});

test("headings of six levels", () => {
  assert.deepEqual(parse("# a\n###### f #").map((block) => [block.level, block.children[0]]), [[1, "a"], [6, "f"]]);
});

test("a list inside a list, numbered lists and tasks", () => {
  const list = only("- one\n  - inner\n    still inner\n  - [x] done\n- [ ] open\n");
  assert.equal(list.ordered, false);
  assert.deepEqual(list.items.map((item) => item.task), [null, false]);
  assert.deepEqual(list.items[0].lists[0].items.map((item) => [item.children[0], item.task]), [["inner still inner", null], ["done", true]]);
  assert.deepEqual([only("3. c\n4. d").ordered, only("3. c\n4. d").start], [true, 3]);
});

test("a table with sides and a pipe inside a cell", () => {
  const table = only("| a | b |\n|:--|--:|\n| 1 | x \\| y |\n");
  assert.deepEqual(table.sides, ["left", "right"]);
  assert.deepEqual(table.rows, [[["1"], ["x | y"]]]);
  assert.equal(only("a | b\nno table").type, "p");
});

test("rules, code with a language, and a paragraph that keeps its lines", () => {
  assert.deepEqual(parse("---\n* * *").map((block) => block.type), ["rule", "rule"]);
  assert.deepEqual(only("```js\nconst a = '# no heading';\n```"), { type: "code", lang: "js", text: "const a = '# no heading';" });
  assert.deepEqual(only("one\ntwo").lines, [["one"], ["two"]]);
});

test("a quote holds blocks, and a callout has a kind and a title", () => {
  assert.deepEqual(only("> said\n> - item").blocks.map((block) => block.type), ["p", "list"]);
  const call = only("> [!WARNING] Mind this\n> text");
  assert.deepEqual([call.type, call.kind, call.title, call.blocks[0].lines], ["callout", "warning", ["Mind this"], [["text"]]]);
});

test("a note embedded on a line of its own is a block", () => assert.deepEqual(only("![[Other]]"), { type: "embed", title: "Other", label: "Other" }));

test("footnotes stand at the end", () => {
  const blocks = parse("[^a]: the note\n  goes on\n\ntext[^a]");
  assert.deepEqual(blocks.map((block) => block.type), ["p", "footnotes"]);
  assert.deepEqual(blocks[1].items, [{ type: "footnote", id: "a", children: ["the note goes on"] }]);
});

test("markup in a note is only text", () => assert.deepEqual(only("<script>alert(1)</script>").lines, [["<script>alert(1)</script>"]]));

// Code: what its pieces are.
const { pieces } = await import("../../web/static/js/notes/md-code.js");
const kinds = (text, name) => pieces(text, name).filter((piece) => piece.kind).map((piece) => [piece.kind, piece.text]);

test("the pieces of code, joined, are the code again", () => {
  const code = "def f(a):\n    return a + 1  # one more\n";
  assert.equal(pieces(code, "python").map((piece) => piece.text).join(""), code);
});

test("keywords, strings, numbers and comments of a language", () => {
  assert.deepEqual(kinds("def f():\n    return 'a' + 14  # why", "py"), [["keyword", "def"], ["call", "f"], ["keyword", "return"], ["string", "'a'"], ["number", "14"], ["comment", "# why"]]);
  assert.deepEqual(kinds("const a = `x ${b}`; // c", "js"), [["keyword", "const"], ["string", "`x ${b}`"], ["comment", "// c"]]);
});

test("a word in a string or a comment is no keyword", () => {
  assert.deepEqual(kinds("'return' # return", "python"), [["string", "'return'"], ["comment", "# return"]]);
});

test("SQL in any case, and the keys of JSON and YAML", () => {
  assert.deepEqual(kinds("select a FROM t -- all", "sql"), [["keyword", "select"], ["keyword", "FROM"], ["comment", "-- all"]]);
  assert.deepEqual(kinds('{"a": "b", "n": null}', "json"), [["name", '"a"'], ["string", '"b"'], ["name", '"n"'], ["constant", "null"]]);
  assert.deepEqual(kinds("key: value\n- other: 3", "yml"), [["name", "key"], ["name", "- other"], ["number", "3"]]);
});

test("functions, types, constants and decorators", () => {
  assert.deepEqual(kinds("@cache\ndef due(days: int) -> Invoice:\n    if (days > MAX_DAYS): return None", "python"),
    [["meta", "@cache"], ["keyword", "def"], ["call", "due"], ["type", "int"], ["type", "Invoice"], ["keyword", "if"], ["constant", "MAX_DAYS"], ["keyword", "return"], ["constant", "None"]]);
  assert.deepEqual(kinds("echo Hello; run(x)", "bash"), [["keyword", "echo"], ["call", "run"]]);
  assert.deepEqual(kinds("SELECT Count(a) FROM T", "sql"), [["keyword", "SELECT"], ["call", "Count"], ["keyword", "FROM"]]);
});

test("a language that is not known stays plain", () => assert.deepEqual(pieces("if x then y", "brainfuck"), [{ kind: "", text: "if x then y" }]));

// Folders: the tree at the side.
const { tree } = await import("../../web/static/js/notes/tree.js");

test("notes lie in their folders, folders in folders, and a folder counts what is below it", () => {
  const top = tree(["A", "A/B", "C"], [{ id: "1", folder: "" }, { id: "2", folder: "A" }, { id: "3", folder: "a/b" }, { id: "4", folder: "Gone" }]);
  assert.deepEqual(top.notes.map((note) => note.id), ["1", "4"]);
  assert.deepEqual(top.folders.map((folder) => [folder.name, folder.count]), [["A", 2], ["C", 0]]);
  assert.deepEqual(top.folders[0].folders.map((folder) => [folder.path, folder.notes.length]), [["A/B", 1]]);
});
