// A note read into a tree of blocks: headings, paragraphs, lists, tables, quotes, callouts, code, rules,
// embedded notes and footnotes. Each taker looks at the line it is given and takes the block that begins
// there, or nothing. Nothing here draws; markdown.js does.
import { inline, target } from "./md-inline.js";
import { list } from "./md-lists.js";

const FENCE = /^\s*(```|~~~)\s*([\w+-]*)/;
const HEADING = /^(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const FOOTNOTE = /^\[\^([^\]\s]+)\]:\s*(.*)$/;
const QUOTE = /^\s*>\s?/;
const DIVIDER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
const CALLOUT = /^\[!(\w+)\][+-]?\s*(.*)$/;
const EMBED = /^\s*!\[\[([^\]]+)\]\]\s*$/;

// Where the lines that belong together end.
function run(lines, at, belongs) {
  let end = at;
  while (end < lines.length && belongs(lines[end], end)) end += 1;
  return end;
}

const one = (pattern, make) => (lines, at) => { const found = lines[at].match(pattern); return found ? { block: make(found), next: at + 1 } : null; };
const heading = one(HEADING, (found) => ({ type: "heading", level: found[1].length, children: inline(found[2]) }));
const rule = one(RULE, () => ({ type: "rule" }));
const embed = one(EMBED, (found) => ({ type: "embed", ...target(found[1]) }));

function fence(lines, at) {
  const open = lines[at].match(FENCE);
  if (!open) return null;
  const end = run(lines, at + 1, (line) => !line.trim().startsWith(open[1]));
  return { block: { type: "code", lang: open[2], text: lines.slice(at + 1, end).join("\n") }, next: end + 1 };
}

function footnote(lines, at) {
  const found = lines[at].match(FOOTNOTE);
  if (!found) return null;
  const end = run(lines, at + 1, (line) => /^\s{2,}\S/.test(line));
  const text = [found[2], ...lines.slice(at + 1, end).map((line) => line.trim())].join(" ");
  return { block: { type: "footnote", id: found[1], children: inline(text) }, next: end };
}

const cells = (line) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));
const side = (mark) => (mark.startsWith(":") && mark.endsWith(":") ? "center" : mark.endsWith(":") ? "right" : "left");

// A row of cells over a row of dashes begins a table.
function table(lines, at) {
  const under = lines[at + 1] || "";
  if (!lines[at].includes("|") || !DIVIDER.test(under) || cells(lines[at]).length !== cells(under).length) return null;
  const end = run(lines, at + 2, (line) => line.includes("|"));
  const row = (line) => cells(line).map(inline);
  return { block: { type: "table", sides: cells(under).map(side), head: row(lines[at]), rows: lines.slice(at + 2, end).map(row) }, next: end };
}

// Lines behind ">": a quote, or a callout where the first says "[!kind] title".
function quote(lines, at) {
  if (!QUOTE.test(lines[at])) return null;
  const end = run(lines, at, (line) => QUOTE.test(line));
  const said = lines.slice(at, end).map((line) => line.replace(QUOTE, ""));
  const call = said[0].match(CALLOUT);
  const block = call ? { type: "callout", kind: call[1].toLowerCase(), title: inline(call[2]), blocks: read(said.slice(1)) } : { type: "quote", blocks: read(said) };
  return { block, next: end };
}

const OTHERS = [fence, heading, rule, footnote, table, quote, list, embed];

// Everything else is a paragraph: until an empty line, or a line that begins another block.
function paragraph(lines, at) {
  const end = run(lines, at + 1, (line, index) => line.trim() && !OTHERS.some((take) => take(lines, index)));
  return { block: { type: "p", lines: lines.slice(at, end).map((line) => inline(line.trim())) }, next: end };
}

function read(lines) {
  const blocks = [];
  let at = 0;
  while (at < lines.length) {
    if (!lines[at].trim()) { at += 1; continue; }
    const taken = [...OTHERS, paragraph].reduce((got, take) => got || take(lines, at), null);
    blocks.push(taken.block);
    at = taken.next;
  }
  return blocks;
}

// The blocks of a note. Its footnotes stand together at the end, in the order they were written.
export function parse(text) {
  const blocks = read(text.replace(/\r\n?/g, "\n").split("\n"));
  const notes = blocks.filter((block) => block.type === "footnote");
  const rest = blocks.filter((block) => block.type !== "footnote");
  return notes.length ? [...rest, { type: "footnotes", items: notes }] : rest;
}
