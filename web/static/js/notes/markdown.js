// A note as it is read: the tree that md-blocks.js reads from Markdown, drawn as templates. Text is always
// put in as text, never as HTML, so what a note holds cannot inject markup.
// draw: { note(title, label), embed(title, label), tag(name) } — how a link to a note, an embedded note and
// a tag are drawn; the app knows the notes, this file does not.
import { html, nothing } from "../../kit/vendor/lit.js";
import { icon } from "./icons.js";
import { parse } from "./md-blocks.js";
import { pieces } from "./md-code.js";
import { entered } from "../lead.js";
import { t } from "./texts.js";

const outside = (href, words) => html`<a href=${href} target="_blank" rel="noopener noreferrer">${words}</a>`;

// The host lets no picture in from another place, so one from the web is a link to it; one held in the note is shown.
function picture(part) {
  if (/^data:image\//i.test(part.src)) return html`<img src=${part.src} alt=${part.alt} loading="lazy">`;
  return /^https?:\/\//i.test(part.src) ? outside(part.src, html`${icon("picture")}${part.alt || t("Picture")}`) : part.alt;
}

// The mark of a footnote leads to the footnote, which stands in the same shadow root.
function mark(part, ctx) {
  const number = ctx.numbers.get(part.id);
  const jump = (event) => { event.target.getRootNode().getElementById(`fn-${part.id}`)?.scrollIntoView({ block: "center" }); };
  return number ? html`<sup><a class="footref" role="link" tabindex="0" aria-label=${`${t("Footnote")} ${number}`} @click=${jump} @keydown=${entered}>${number}</a></sup>` : `[^${part.id}]`;
}

const INLINE = {
  strong: (part, ctx) => html`<strong>${words(part.children, ctx)}</strong>`,
  em: (part, ctx) => html`<em>${words(part.children, ctx)}</em>`,
  strike: (part, ctx) => html`<s>${words(part.children, ctx)}</s>`,
  mark: (part, ctx) => html`<mark>${words(part.children, ctx)}</mark>`,
  code: (part) => html`<code>${part.text}</code>`,
  link: (part, ctx) => outside(part.href, words(part.children, ctx)),
  wiki: (part, ctx) => ctx.draw.note(part.title, part.label),
  embed: (part, ctx) => ctx.draw.note(part.title, part.label),  // inside a line an embedded note is a link to it
  tag: (part, ctx) => ctx.draw.tag(part.name),
  image: picture,
  footref: mark,
};

const words = (parts, ctx) => parts.map((part) => (typeof part === "string" ? part : INLINE[part.type](part, ctx)));

const HEADINGS = [(w) => html`<h1>${w}</h1>`, (w) => html`<h2>${w}</h2>`, (w) => html`<h3>${w}</h3>`, (w) => html`<h4>${w}</h4>`, (w) => html`<h5>${w}</h5>`, (w) => html`<h6>${w}</h6>`];

function item(entry, ctx) {
  const box = entry.task === null ? nothing : html`<input type="checkbox" disabled .checked=${entry.task} aria-label=${t(entry.task ? "Done" : "Open")}>`;
  return html`<li class=${entry.task === null ? "" : "task"}>${box}<span>${words(entry.children, ctx)}</span>${entry.lists.map((inner) => list(inner, ctx))}</li>`;
}

function list(block, ctx) {
  const items = block.items.map((entry) => item(entry, ctx));
  return block.ordered ? html`<ol start=${block.start}>${items}</ol>` : html`<ul>${items}</ul>`;
}

function table(block, ctx) {
  const cell = (parts, index) => html`<td class=${block.sides[index] || "left"}>${words(parts, ctx)}</td>`;
  return html`<div class="table" tabindex="0"><table>
    <thead><tr>${block.head.map((parts, index) => html`<th class=${block.sides[index]}>${words(parts, ctx)}</th>`)}</tr></thead>
    <tbody>${block.rows.map((row) => html`<tr>${row.map(cell)}</tr>`)}</tbody></table></div>`;
}

// A callout says what kind it is in words; only a warning also has its own colour.
function callout(block, ctx) {
  const kind = block.kind.charAt(0).toUpperCase() + block.kind.slice(1);
  const grave = ["warning", "caution", "danger", "error", "bug", "failure"].includes(block.kind);
  return html`<aside class="callout ${grave ? "grave" : ""}"><p class="kind">${block.title.length ? words(block.title, ctx) : t(kind)}</p>${blocks(block.blocks, ctx)}</aside>`;
}

// Code keeps every sign it has; what a piece is shows in its colour and, for a comment, in its slant.
function code(block) {
  const drawn = pieces(block.text, block.lang).map((piece) => (piece.kind ? html`<span class=${piece.kind}>${piece.text}</span>` : piece.text));
  return html`<pre data-lang=${block.lang || nothing}>${drawn}</pre>`;
}

const footnote = (entry, ctx) => html`<li id=${`fn-${entry.id}`} tabindex="-1">${words(entry.children, ctx)}</li>`;

const BLOCKS = {
  heading: (block, ctx) => HEADINGS[block.level - 1](words(block.children, ctx)),
  p: (block, ctx) => html`<p>${block.lines.map((line, index) => (index ? [html`<br>`, words(line, ctx)] : words(line, ctx)))}</p>`,
  list,
  table,
  callout,
  quote: (block, ctx) => html`<blockquote>${blocks(block.blocks, ctx)}</blockquote>`,
  code,
  rule: () => html`<hr>`,
  embed: (block, ctx) => ctx.draw.embed(block.title, block.label),
  footnote: (block, ctx) => html`<p>${words(block.children, ctx)}</p>`,
  footnotes: (block, ctx) => html`<ol class="footnotes" aria-label=${t("Footnotes")}>${block.items.map((entry) => footnote(entry, ctx))}</ol>`,
};

const blocks = (all, ctx) => all.map((block) => BLOCKS[block.type](block, ctx));

export function markdown(text, draw) {
  const all = parse(text);
  const notes = all.find((block) => block.type === "footnotes")?.items || [];
  return blocks(all, { draw, numbers: new Map(notes.map((entry, index) => [entry.id, index + 1])) });
}
