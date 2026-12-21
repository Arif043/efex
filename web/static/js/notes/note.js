// One note in the middle: written or read. Beside it, always in sight, the graph of what it is linked with,
// then what links here, what it links to and what is not written yet.
import { entered } from "../lead.js";
import "./graph.js";
import { html, nothing } from "../../kit/vendor/lit.js";
import { chatButton } from "./chat.js";
import { places } from "./folders.js";
import { icon } from "./icons.js";
import { markdown } from "./markdown.js";
import { t } from "./texts.js";
import { sure } from "../../ui/ask.js";
import { follow, linkLayer } from "../../ui/links.js";

const MODES = [["write", "Write", "pencil"], ["read", "Read", "read"], ["graph", "Graph", "graph"]];

// Without an open note there is nothing to write or read: the graph of everything is what is shown.
const shown = (shell) => (shell.id ? shell.mode : "graph");

export function modes(shell) {
  const options = MODES.map(([mode, text, drawing]) => [mode, t(text), icon(drawing)]);
  return html`<ui-segmented label=${t("View")} .options=${options} .value=${shown(shell)} .off=${shell.id ? [] : ["write", "read"]} ?compact=${shell.narrow}
    @change=${(event) => shell.show(event.target.value)}></ui-segmented>`;
}

// The text of a note without its own first heading, where that only repeats the title.
const body = (title, text) => text.replace(new RegExp(`^#\\s+${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\n`, "i"), "");

// Another note shown inside the one that is read. What it embeds itself is only linked: one level, no circle.
function embedded(shell, id, title) {
  const text = shell.embeds.text(id);
  return html`<section class="embed"><a class="from" role="link" tabindex="0" @click=${() => shell.host.go(`n/${id}`)} @keydown=${entered}>${title}${icon("chevron")}</a>
    ${text === null ? nothing : markdown(body(title, text), draw(shell, true))}</section>`;
}

// How the reader draws what only the app knows: a link to the note of a title (or, where there is none,
// the way to write it), a note embedded in another, and a tag, which looks for itself in all notes.
function draw(shell, inside = false) {
  const byTitle = new Map(shell.notes.map((note) => [note.title.toLowerCase(), note.id]));
  const note = (title, label) => {
    const id = byTitle.get(title.toLowerCase());
    return id ? html`<a class="wiki" role="link" tabindex="0" @click=${() => shell.host.go(`n/${id}`)} @keydown=${entered}>${label}</a>`
      : html`<a class="wiki unwritten" role="link" tabindex="0" title=${t("Not written yet")} @click=${() => shell.create(title)} @keydown=${entered}>${label}</a>`;
  };
  const embed = (title, label) => (byTitle.has(title.toLowerCase()) && !inside ? embedded(shell, byTitle.get(title.toLowerCase()), title) : html`<p>${note(title, label)}</p>`);
  const tag = (name) => html`<a class="tag" role="link" tabindex="0" @click=${() => shell.search(`#${name}`)} @keydown=${entered}>#${name}</a>`;
  return { note, embed, tag };
}

function put(shell, area, title) {
  const cursor = area.selectionStart;
  const start = area.value.slice(0, cursor).lastIndexOf("[[");
  area.value = `${area.value.slice(0, start)}[[${title}]]${area.value.slice(cursor).replace(/^\]\]/, "")}`;
  area.focus();
  area.selectionStart = area.selectionEnd = start + title.length + 4;
  shell.typed(area);
}

function writing(shell, note) {
  const text = shell.draft.id === note.id ? shell.draft.text : note.content;
  const renamed = (event) => { const title = event.target.value.trim(); if (title && title !== note.title) shell.retitle(note, title); };
  const offers = shell.offers.map((entry) => html`<ui-button @click=${(event) => put(shell, event.currentTarget.closest(".sheet").querySelector("textarea.text"), entry.title)}>${entry.title}</ui-button>`);
  return html`<div class="sheet writing"><textarea class="title" rows="1" aria-label=${t("Title")} .value=${note.title} @change=${renamed} @keydown=${(event) => { if (event.key === "Enter") { event.preventDefault(); event.target.blur(); } }}></textarea>
    <div class="ui-linked text">${linkLayer(text)}<textarea class="text" aria-label=${note.title} spellcheck="true" placeholder=${t("Write in Markdown. Link another note with [[Title]].")}
      .value=${text} @input=${(event) => shell.typed(event.target)} @click=${(event) => shell.offer(event.target)} @keyup=${(event) => shell.offer(event.target)}
      @scroll=${(event) => follow(event.target)}></textarea></div>
    ${offers.length ? html`<div class="offers"><small>${t("Link to")}</small>${offers}</div>` : nothing}</div>`;
}

// The note as a page. Its own first heading is left out where it only repeats the title.
function reading(shell, note) {
  const text = body(note.title, shell.draft.id === note.id ? shell.draft.text : note.content);
  return html`<article class="sheet reading"><h1>${note.title}</h1>
    ${text.trim() ? markdown(text, draw(shell)) : html`<ui-empty heading=${t("This note is empty.")}></ui-empty>`}</article>`;
}

const group = (title, rows) => html`<ui-group heading=${t(title)}>${rows}</ui-group>`;
const to = (shell, entry) => html`<ui-row label=${entry.title} href=${shell.host.link(`n/${entry.id}`)}></ui-row>`;

function beside(shell, note) {
  const remove = async () => { if (await sure(shell, t("Remove this note?"), { detail: t("Links to it will lead to nothing."), yes: t("Remove"), no: t("Cancel"), bad: true }) && await shell.run("note-remove", [note.id]) !== false) shell.host.back(""); };
  const unwritten = note.missing.map((title) => html`<ui-row press label=${title} detail=${t("Not written yet")} @click=${() => shell.create(title)}><span slot="lead">${icon("plus")}</span></ui-row>`);
  const where = html`<ui-row label=${t("Folder")}><ui-select label=${t("Folder")} .options=${places(shell)} .value=${note.folder}
    @change=${(event) => shell.run("note-move", [note.id], { to: event.target.value })}></ui-select></ui-row>`;
  return html`<aside class="beside">
    <ui-group class="around" heading=${t("Around this note")}><notes-graph near .graph=${shell.graph} centre=${note.id}
      @open=${(event) => shell.host.go(`n/${event.detail.id}`)} @write=${(event) => shell.create(event.detail.title)}></notes-graph></ui-group>
    ${group("Linked from", note.backlinks.length ? note.backlinks.map((entry) => to(shell, entry)) : html`<ui-row detail=${t("No note links here.")}></ui-row>`)}
    ${note.links.length ? group("Links to", note.links.map((entry) => to(shell, entry))) : nothing}
    ${unwritten.length ? group("Not written yet", unwritten) : nothing}
    ${shell.folders.length ? group("Folder", where) : nothing}
    <ui-button class="away" @click=${() => { shell.past = "note"; }}>${icon("history")}${t("History")}</ui-button>
    <ui-button class="away" kind="bad" @click=${remove}>${t("Remove note")}</ui-button></aside>`;
}

// What of the graph is shown: the two kinds of notes that say something is missing can be put out of sight.
const KINDS = [["alone", "Show notes alone"], ["missing", "Show unwritten"]];

function everything(shell) {
  const count = shell.graph.nodes.filter((node) => !node.missing).length;
  const words = shell.sought.trim().toLowerCase();
  const hits = shell.graph.nodes.filter((node) => node.title.toLowerCase().includes(words)).length;
  const said = !words ? `${count} ${t("notes")} · ${shell.graph.lines.length} ${t("links")}` : hits ? `${hits} ${t("found")}` : t("Nothing found.");
  const kinds = (event) => { for (const [name] of KINDS) shell[name] = event.target.values.includes(name); };
  return html`<div class="field">
    <div class="over"><ui-input class="find" type="search" label=${t("Find in the graph")} placeholder=${t("Find in the graph")} .value=${shell.sought}
        @input=${(event) => { shell.sought = event.target.value; }}><span slot="lead">${icon("search")}</span></ui-input>
      <ui-toggles label=${t("View")} .options=${KINDS.map(([name, text]) => [name, t(text)])} .values=${KINDS.map(([name]) => name).filter((name) => shell[name])} @change=${kinds}></ui-toggles>
      <small role="status">${said}</small></div>
    <notes-graph .graph=${shell.graph} centre=${shell.id} query=${shell.sought} ?alone=${shell.alone} ?missing=${shell.missing}
      @open=${(event) => { shell.mode = "read"; shell.host.go(`n/${event.detail.id}`); }} @write=${(event) => shell.create(event.detail.title)}></notes-graph>
    <p class="hint">${t("Drag a note, scroll to zoom, pull the ground to move.")}</p></div>`;
}

function bar(shell, note) {
  const state = note && shell.draft.id === note.id ? shell.draft.state : "saved";
  const said = note && shell.mode === "write" ? html`<small class="state ${state}" role="status">${t(state === "saved" ? "saved" : state === "saving" ? "saving" : "not saved")}</small>` : html`<span></span>`;
  return html`<header class="bar"><ui-button icon class="back" label=${t("Back")} @click=${() => shell.host.back("")}>${icon("back")}</ui-button>${modes(shell)}
    <span class="tools">${said}${chatButton(shell)}</span></header>`;
}

export function main(shell) {
  const note = shell.note && shell.note.id === shell.id ? shell.note : null;
  if (shown(shell) === "graph" && (shell.mode === "graph" || shell.graph.nodes.length)) return html`<section class="main wide">${bar(shell, note)}${shell.graph.nodes.length ? everything(shell) : html`<ui-empty heading=${t("No notes to draw yet.")}></ui-empty>`}</section>`;
  if (!note) return html`<section class="main wide">${bar(shell, null)}${shell.id ? nothing : html`<ui-empty heading=${t("Choose a note or write a new one.")}></ui-empty>`}</section>`;
  return html`<section class="main">${bar(shell, note)}<div class="page">${shell.mode === "write" ? writing(shell, note) : reading(shell, note)}</div></section>${beside(shell, note)}`;
}
