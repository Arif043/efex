// The side with all notes: a large title, search, the notes in their folders as one grouped list, and the
// ways to a new note and a new folder. Built from the widgets of the design system (ui/).
import { html, nothing } from "../../kit/vendor/lit.js";
import { idIn } from "./api.js";
import { agentSide, chatButton, inAgent } from "./chat.js";
import { dragged, dropped, foldering, inside, left, over, places } from "./folders.js";
import { icon } from "./icons.js";
import { addButton, filing, inFiles, shelfSide } from "./shelf.js";
import { t } from "./texts.js";
import { tree } from "./tree.js";

async function added(shell, event) {
  const box = event.currentTarget.closest(".adding");
  const title = box.querySelector("ui-input");
  if (!title.check()) return;
  const done = await shell.run("note-add", [], { title: title.value, folder: box.querySelector("ui-select")?.value || null }, "");
  if (done === false) return;
  Object.assign(shell, { adding: null, mode: "write" });
  shell.host.go(`n/${idIn(done)}`);
}

function adding(shell) {
  if (!shell.adding) return nothing;
  const cancel = () => { shell.adding = null; shell.problem = ""; };
  const add = (event) => added(shell, event);
  return html`<div class="adding" @enter=${add}><ui-input required label=${t("Title of the new note")} placeholder=${t("Title of the new note")}></ui-input>
    ${shell.folders.length ? html`<ui-select label=${t("Folder")} .options=${places(shell)} .value=${shell.adding.folder}></ui-select>` : nothing}
    <div><ui-button kind="quiet" @click=${cancel}>${t("Cancel")}</ui-button><ui-button kind="filled" @click=${add}>${t("Add")}</ui-button></div></div>`;
}

// The dot of a note says how it stands: filled when it is linked, hollow when it stands alone.
function row(shell, note, detail) {
  const alone = note.links === 0 && note.backlinks === 0;
  return html`<ui-row drag label=${note.title} detail=${detail || nothing} href=${shell.host.link(`n/${note.id}`)} ?current=${note.id === shell.id}
    @dragstart=${(event) => dragged(event, note)}><i slot="lead" class="dot ${alone ? "alone" : ""}" title=${alone ? t("alone") : ""}></i></ui-row>`;
}

function checks(shell) {
  const groups = [
    ["duplicate", t("Duplicate titles")], ["missing", t("Missing link targets")],
    ["alone", t("Unlinked notes")], ["long", t("Long notes")],
  ];
  const words = shell.filterText.toLowerCase().trim().split(/\s+/);
  const hits = shell.issues.filter((issue) => {
    const text = [issue.title, issue.target, issue.folder, ...(issue.paths || [])].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
  if (!hits.length) return html`<ui-empty heading=${shell.issues.length ? t("Nothing found.") : t("No note issues found.")}></ui-empty>`;
  return groups.map(([kind, heading]) => {
    const rows = hits.filter((issue) => issue.kind === kind);
    if (!rows.length) return nothing;
    return html`<ui-group heading=${`${heading} · ${rows.length}`}>${rows.map((issue) => {
      if (issue.paths) return html`<ui-row wide label=${issue.title}><div class="paths">${issue.paths.map((path) => html`<div>${path}</div>`)}</div></ui-row>`;
      const detail = issue.target ? `[[${issue.target}]]` : issue.lines ? `${issue.lines} / ${issue.limit} ${t("lines")}` : "";
      return html`<ui-row label=${issue.title} detail=${[issue.folder, detail].filter(Boolean).join(" · ") || nothing}
        href=${issue.id ? shell.host.link(`n/${issue.id}`) : nothing} ?current=${Boolean(issue.id && issue.id === shell.id)}></ui-row>`;
    })}</ui-group>`;
  });
}

function listed(shell) {
  if (shell.checking && shell.issues) return checks(shell);
  if (shell.found) return shell.found.length ? html`<ui-group>${shell.found.map((note) => row(shell, note, note.excerpt))}</ui-group>` : html`<ui-empty heading=${t("Nothing found.")}></ui-empty>`;
  if (!shell.notes.length && !shell.folders.length) return html`<ui-empty heading=${t("No note yet.")}></ui-empty>`;
  return html`<ui-group>${inside(shell, tree(shell.folders, shell.notes), row)}</ui-group>`;
}

const button = (name, drawing, run) => html`<ui-button icon label=${t(name)} @click=${run}>${icon(drawing)}</ui-button>`;

// Notes, files, or the agent that keeps them: one at a time.
const HALVES = [["notes", "Notes", "read"], ["files", "Files", "file"], ["agent", "Agent", "chat"]];
const PLACES = { notes: "", files: "f", agent: "a" };

function halves(shell) {
  const options = HALVES.map(([half, text]) => [half, t(text)]);  // words alone: three of them fit the side
  return html`<ui-segmented class="halves" label=${t("Context")} .options=${options} .value=${inAgent(shell) ? "agent" : inFiles(shell) ? "files" : "notes"}
    @change=${(event) => shell.host.go(PLACES[event.target.value], { replace: true })}></ui-segmented>`;
}

function files(shell) {
  return html`<aside class="side" aria-label=${t("Files")}>
    <header><h1>${t("Context")}</h1><span>${chatButton(shell)}${button("New folder", "folder-plus", () => { shell.filing = true; })}${addButton(shell)}</span></header>
    ${halves(shell)}${filing(shell)}${shelfSide(shell)}</aside>`;
}

export function sidebar(shell) {
  if (inFiles(shell)) return files(shell);
  if (inAgent(shell)) return html`<aside class="side" aria-label=${t("Agent")}><header><h1>${t("Context")}</h1></header>${halves(shell)}${agentSide()}</aside>`;
  const checking = shell.checking && shell.issues !== null;
  const search = checking ? t("Filter issues") : t("Search");
  const input = (event) => {
    if (checking) shell.filterText = event.target.value;
    else shell.search(event.target.value);
  };
  const here = shell.note && shell.note.id === shell.id ? shell.note.folder : "";
  return html`<aside class="side" aria-label=${t("Notes")}>
    <header><h1>${t("Context")}</h1><span>${chatButton(shell)}${button("Removed notes", "history", () => { shell.past = "removed"; })}${button("New folder", "folder-plus", () => { shell.foldering = true; })}${button("New note", "plus", () => { shell.adding = { folder: here }; })}</span></header>
    ${halves(shell)}${adding(shell)}${foldering(shell)}
    <div class="search"><ui-input type="search" label=${search} placeholder=${search} .value=${checking ? shell.filterText : shell.query} @input=${input}>
      <span slot="lead">${icon("search")}</span></ui-input>
    ${shell.issues === null ? nothing : html`<ui-button kind=${checking ? "filled" : "quiet"} .pressed=${checking}
      @click=${() => { shell.checking = !checking; shell.filterText = ""; }}>${t("Check")} · ${shell.issues.length}</ui-button>`}</div>
    <div class="scroll" @dragover=${over} @dragleave=${left} @drop=${(event) => dropped(shell, event, "")}>${listed(shell)}</div></aside>`;
}
