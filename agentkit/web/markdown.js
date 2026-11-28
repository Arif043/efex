// Minimal Markdown to DOM nodes: headings, lists, code, bold, italic, inline code.
// Builds nodes, never HTML strings, so record text cannot inject markup.
import { h } from "./dom.js";

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|_[^_]+_)/;

function inline(text) {
  return text.split(INLINE).filter(Boolean).map((part) => {
    if (part.startsWith("**")) return h("strong", null, part.slice(2, -2));
    if (part.startsWith("`")) return h("code", null, part.slice(1, -1));
    if (part.startsWith("_") && part.length > 2) return h("em", null, part.slice(1, -1));
    return part;
  });
}

function kind(line) {
  if (/^#{1,6}\s/.test(line)) return "heading";
  if (/^\s*[-*]\s/.test(line)) return "ul";
  if (/^\s*\d+[.)]\s/.test(line)) return "ol";
  return line.trim() ? "p" : "blank";
}

function block(type, lines) {
  if (type === "heading") {
    const level = Math.min(lines[0].match(/^#+/)[0].length, 3);
    return h(`h${level}`, null, inline(lines[0].replace(/^#+\s*/, "")));
  }
  if (type === "ul" || type === "ol") {
    return h(type, null, lines.map((line) => h("li", null, inline(line.replace(/^\s*([-*]|\d+[.)])\s+/, "")))));
  }
  return h("p", null, lines.flatMap((line, i) => (i ? [h("br"), ...inline(line)] : inline(line))));
}

function fenced(lines, start) {
  let end = start + 1;
  while (end < lines.length && !lines[end].startsWith("```")) end += 1;
  return { node: h("pre", null, h("code", null, lines.slice(start + 1, end).join("\n"))), next: end + 1 };
}

function grouped(lines, start) {
  const type = kind(lines[start]);
  let end = start + 1;
  const joins = type === "heading" ? () => false : (line) => kind(line) === type && !line.startsWith("```");
  while (end < lines.length && joins(lines[end])) end += 1;
  return { node: block(type, lines.slice(start, end)), next: end };
}

export function markdown(text) {
  const lines = (text || "").split("\n");
  const nodes = [];
  for (let i = 0; i < lines.length;) {
    if (kind(lines[i]) === "blank") { i += 1; continue; }
    const found = lines[i].startsWith("```") ? fenced(lines, i) : grouped(lines, i);
    nodes.push(found.node);
    i = found.next;
  }
  return h("div", { class: "md" }, nodes);
}
