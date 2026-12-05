// Minimal Markdown as templates: headings, lists, code, bold, italic, inline code, and links to notes, [[Title]],
// marked as everywhere (ui/links.js).
// Text is always put in as text, never as HTML, so what an agent writes cannot inject markup.
import { html } from "./vendor/lit.js";
import { marked } from "../ui/links.js";

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|_[^_]+_)/;

function inline(text) {
  return text.split(INLINE).filter(Boolean).map((part) => {
    if (part.startsWith("**")) return html`<strong>${part.slice(2, -2)}</strong>`;
    if (part.startsWith("`")) return html`<code>${part.slice(1, -1)}</code>`;
    if (part.startsWith("_") && part.length > 2) return html`<em>${part.slice(1, -1)}</em>`;
    return marked(part);
  });
}

function kind(line) {
  if (/^#{1,6}\s/.test(line)) return "heading";
  if (/^\s*[-*]\s/.test(line)) return "ul";
  if (/^\s*\d+[.)]\s/.test(line)) return "ol";
  return line.trim() ? "p" : "blank";
}

function block(type, lines) {
  const items = () => lines.map((line) => html`<li>${inline(line.replace(/^\s*([-*]|\d+[.)])\s+/, ""))}</li>`);
  if (type === "heading") return html`<h3>${inline(lines[0].replace(/^#+\s*/, ""))}</h3>`;
  if (type === "ul") return html`<ul>${items()}</ul>`;
  if (type === "ol") return html`<ol>${items()}</ol>`;
  return html`<p>${lines.map((line, i) => (i ? [html`<br>`, inline(line)] : inline(line)))}</p>`;
}

function fenced(lines, start) {
  let end = start + 1;
  while (end < lines.length && !lines[end].startsWith("```")) end += 1;
  return { node: html`<pre><code>${lines.slice(start + 1, end).join("\n")}</code></pre>`, next: end + 1 };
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
  return html`<div class="md">${nodes}</div>`;
}
