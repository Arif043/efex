// Markdown as templates: headings, lists, tables, quotes, code, bold, italic, struck words, links, and links to
// notes, [[Title]], marked as everywhere (ui/links.js). What the text says is read in md.js; here it is drawn.
// Text is always put in as text, never as HTML, so what an agent writes cannot inject markup.
import { html, nothing } from "./vendor/lit.js";
import { blocks, spans } from "./md.js";
import { marked } from "../ui/links.js";

function span(part) {
  if (typeof part === "string") return marked(part);
  if (part.type === "code") return html`<code>${part.text}</code>`;
  const inner = part.children.map(span);
  if (part.type === "strong") return html`<strong>${inner}</strong>`;
  if (part.type === "strike") return html`<s>${inner}</s>`;
  if (part.type === "link") return html`<a href=${part.href} target="_blank" rel="noopener noreferrer">${inner}</a>`;
  return html`<em>${inner}</em>`;
}

const inline = (text) => spans(text).map(span);
const lined = (lines) => lines.map((line, i) => (i ? [html`<br>`, inline(line)] : inline(line)));

function list(block) {
  const items = block.items.map((item) => html`<li>${lined(item.text.split("\n"))}${item.lists.map(list)}</li>`);
  return block.ordered ? html`<ol start=${block.start}>${items}</ol>` : html`<ul>${items}</ul>`;
}

// A table may be wider than the chat: it scrolls in its own frame.
function table(block) {
  const row = (cells, cell) => html`<tr>${block.head.map((_, i) => cell(cells[i] ?? "", block.align[i] || nothing))}</tr>`;
  return html`<div class="table"><table><thead>${row(block.head, (text, side) => html`<th class=${side}>${inline(text)}</th>`)}</thead>
    <tbody>${block.rows.map((cells) => row(cells, (text, side) => html`<td class=${side}>${inline(text)}</td>`))}</tbody></table></div>`;
}

function heading(block) {
  const text = inline(block.text);
  return block.level === 1 ? html`<h2>${text}</h2>` : block.level === 2 ? html`<h3>${text}</h3>` : html`<h4>${text}</h4>`;
}

function drawn(block) {
  if (block.type === "heading") return heading(block);
  if (block.type === "list") return list(block);
  if (block.type === "table") return table(block);
  if (block.type === "quote") return html`<blockquote>${block.blocks.map(drawn)}</blockquote>`;
  if (block.type === "code") return html`<pre><code>${block.text}</code></pre>`;
  if (block.type === "rule") return html`<hr>`;
  return html`<p>${lined(block.lines)}</p>`;
}

export function markdown(text) {
  return html`<div class="md">${blocks(text).map(drawn)}</div>`;
}
