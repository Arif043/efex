// The files of the context: documents as they came (a contract, a price list, a picture), beside the notes. At
// the side every folder as a tree, as the notes have it: a folder opens and closes, takes files dropped on it
// (from the computer, or a file dragged from another folder) and can be removed. In the middle the file that is
// open fills the room, as the browser can show it (a PDF at the width of the page, a picture, the start of a
// text), with where it lies and the way to remove it above it. Files keep no versions: what is removed is gone,
// so that is asked first. The address of an open file is "f/<its name>".
import { browser } from "../../kit/server.js";
import { html, nothing } from "../../kit/vendor/lit.js";
import { sure } from "../../ui/ask.js";
import { droppedFiles } from "../../ui/drop.js";
import { chatButton } from "./chat.js";
import { icon } from "./icons.js";
import { tree } from "./tree.js";
import { t } from "./texts.js";

const WHOLE_TEXT = 64000;  // of a longer text only the beginning comes back
const lead = (drawing) => html`<span slot="lead">${drawing}</span>`;
export const sized = (bytes) => (bytes < 1000 ? `${bytes} B` : bytes < 1e6 ? `${Math.round(bytes / 1000)} KB` : `${(bytes / 1e6).toFixed(1)} MB`);
const parentOf = (name) => name.split("/").slice(0, -1).join("/");
const titleOf = (name) => name.split("/").pop();

// The calls of the shelf to the workspace's server: the host lists, opens and takes files through the contract.
export class Shelf {
  constructor(base, server = browser) {
    Object.assign(this, { base, server });
  }

  // Every folder and every file at once: {folders: [paths], files: [{name, title, folder, size, modified}]}.
  async all() {
    const answer = await this.server.fetch(`${this.base}api/shelf`);
    const found = await answer.json();
    if (!answer.ok) throw new Error(found.error || answer.statusText);
    return found;
  }

  // What a file is shown as: a picture or a PDF by its address, a text as text, or nothing to show.
  async shown(name) {
    const answer = await this.server.fetch(`${this.base}api/files/open`, { method: "POST", body: JSON.stringify({ name }), headers: { "Content-Type": "application/json" } });
    if (!answer.ok) return { none: true };
    const kind = (answer.headers.get("Content-Type") || "").split(";")[0];
    if (kind === "text/plain") return { text: await answer.text() };
    return { [kind === "application/pdf" ? "pdf" : "picture"]: URL.createObjectURL(await answer.blob()) };
  }

  async add(file, folder) {
    const answer = await this.server.fetch(`${this.base}api/files/add`, { method: "POST", body: file,
      headers: { "x-name": encodeURIComponent(file.name), "x-folder": encodeURIComponent(folder) } });
    const said = await answer.json();
    if (!answer.ok) throw new Error(said.error || answer.statusText);
    return String(said.output || "").replace(/^File added: /, "");
  }
}

// The name of the open file, "" for none.
export const fileOf = (shell) => (shell.path.startsWith("f/") ? decodeURIComponent(shell.path.slice(2)) : "");
export const inFiles = (shell) => shell.path === "f" || shell.path.startsWith("f/");

// Reads the tree at the side and, when the address names one, the file in the middle.
export async function browse(shell) {
  const name = fileOf(shell);
  if (name && shell.doc?.name !== name) {
    shell.at = parentOf(name);
    const doc = { name, title: titleOf(name), loading: true };
    shell.doc = doc;
    const shown = await shell.shelf.shown(name);
    if (shell.doc === doc) shell.doc = { name, title: doc.title, ...shown };
  }
  if (!name) shell.doc = null;
  shell.shelved = await shell.shelf.all();
}

// Files chosen or dropped go into a folder (the top without one), one after the other; a file that came in a folder
// keeps the folders it lay in below that ("folder" of the file). One file alone is opened afterwards.
// A few go at once; the side shows how far it has come and can stop what has not begun.
const AT_ONCE = 4;
async function added(shell, files, folder = "") {
  if (shell.uploading || !files.length) return;
  const work = { name: files[0].name, done: 0, total: files.length, failed: [], stopped: false };
  const show = () => { shell.uploading = { ...work }; };
  work.stop = () => { work.stopped = true; show(); };  // the side holds a copy; this reaches the work itself
  shell.problem = "";
  show();
  let next = 0;
  let last = "";
  const one = async () => {
    while (next < files.length && !work.stopped) {
      const file = files[next++];
      work.name = file.name;
      show();
      const into = [folder, file.folder].filter(Boolean).join("/");
      last = await shell.shelf.add(file, into).catch((error) => { work.failed.push(`${file.name}: ${error.message}`); return last; });
      work.done += 1;
      show();
    }
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, files.length) }, one));
  shell.uploading = null;
  if (work.failed.length) shell.problem = work.failed.length === 1 ? work.failed[0] : `${work.failed.length} ${t("files could not be added")}: ${work.failed[0]} …`;
  if (last && files.length === 1) shell.host.go(`f/${encodeURIComponent(last)}`, { replace: true });
  else await browse(shell).catch(() => {});
}

// How far the adding has come: the file at hand, a line that fills, and a way to stop.
function uploading(shell) {
  const work = shell.uploading;
  if (!work) return nothing;
  return html`<div class="uploading" role="status"><div><span>${t("Adding")} ${work.name}</span>
    ${work.total > 1 ? html`<small>${work.done} / ${work.total}</small>` : nothing}</div>
    <ui-progress value=${work.total > 1 ? work.done / work.total : nothing} label=${t("Adding")}></ui-progress>
    ${work.total > 1 ? html`<ui-button kind="quiet" ?disabled=${work.stopped} @click=${work.stop}>${t(work.stopped ? "Stopping …" : "Stop")}</ui-button>` : nothing}</div>`;
}

// The browser's own window to choose files, or one folder with everything in it.
function choose(shell, folder = "", whole = false) {
  const input = Object.assign(document.createElement("input"), { type: "file", multiple: true, webkitdirectory: whole });
  const lay = (file) => Object.assign(file, { folder: whole ? file.webkitRelativePath.split("/").slice(0, -1).join("/") : "" });
  input.addEventListener("change", () => added(shell, [...input.files].filter((file) => !file.name.startsWith(".")).map(lay), folder));
  input.click();
}

// "+": files, or a whole folder with the folders in it.
const adder = (shell, folder, label, slot) => html`<ui-menu icon slot=${slot || nothing} kind=${slot ? "quiet" : nothing} label=${label}
  .items=${[["files", t("Add files …")], ["folder", t("Add a folder …")]]} @select=${(event) => choose(shell, folder, event.target.value === "folder")}>${icon("plus")}</ui-menu>`;

// A file is dragged by its row onto a folder; files from the computer may be dropped on a folder too.
const KIND = "text/x-context-file";
const over = (event) => { event.preventDefault(); event.stopPropagation(); event.currentTarget.classList.add("target"); };
const left = (event) => event.currentTarget.classList.remove("target");
function dropped(shell, event, folder) {
  over(event);
  left(event);
  const name = event.dataTransfer.getData(KIND);
  if (name && parentOf(name) !== folder) shell.run("file-move", [], { file: name, to: folder }).then((done) => {
    const now = String(done || "").match(/ is now (.+)$/);
    if (now && name === fileOf(shell)) shell.host.go(`f/${encodeURIComponent(now[1])}`, { replace: true });
  });
  else if (event.dataTransfer.files.length) droppedFiles(event.dataTransfer).then((files) => added(shell, files, folder));
}

// An empty folder goes at once; one that holds something says how much would be lost first.
async function removeFolder(shell, folder) {
  const holds = folder.count || folder.folders.length;
  const lost = `${folder.path}: ${folder.count} ${t(folder.count === 1 ? "file" : "files")}. ${t("Files keep no versions: they are gone afterwards.")}`;
  const agreed = !holds || await sure(shell, t("Remove this folder with everything in it?"), { detail: lost, yes: t("Remove"), no: t("Cancel"), bad: true });
  if (agreed && await shell.run("file-folder-remove", [], { folder: folder.path }) !== false && parentOf(fileOf(shell)).startsWith(folder.path)) shell.host.back("f");
}

function fold(shell, path) {
  const shut = new Set(shell.shut);
  if (!shut.delete(path)) shut.add(path);
  shell.shut = shut;
}

function file(shell, entry) {
  return html`<ui-row drag label=${entry.title} detail=${sized(entry.size)} href=${shell.host.link(`f/${encodeURIComponent(entry.name)}`)}
    ?current=${entry.name === fileOf(shell)} @dragstart=${(event) => event.dataTransfer.setData(KIND, entry.name)}>${lead(icon("file"))}</ui-row>`;
}

function folder(shell, entry) {
  const act = (name, drawing, run) => html`<ui-button slot="actions" icon kind="quiet" label=${t(name)} @click=${run}>${icon(drawing)}</ui-button>`;
  return html`<ui-fold data-drop label=${entry.name} meta=${entry.count} ?open=${!shell.shut.has(entry.path)} @toggle=${(event) => { event.stopPropagation(); fold(shell, entry.path); }}
    @dragover=${over} @dragleave=${left} @drop=${(event) => dropped(shell, event, entry.path)}>
    ${lead(icon("folder"))}${adder(shell, entry.path, t("Add files here"), "actions")}${act("Remove folder with what is in it", "trash", () => removeFolder(shell, entry))}
    ${inside(shell, entry)}</ui-fold>`;
}

const inside = (shell, entry) => [entry.folders.map((inner) => folder(shell, inner)), entry.notes.map((entry) => file(shell, entry))];

// The side while the files are shown: every folder and file, and the way to add more.
export function shelfSide(shell) {
  const { shelved } = shell;
  const empty = shelved && !shelved.folders.length && !shelved.files.length;
  const list = !shelved ? nothing : empty ? html`<ui-empty heading=${t("No file yet.")} text=${t("Drop files here or add them with +.")}></ui-empty>`
    : html`<ui-group data-drop @dragover=${over} @dragleave=${left} @drop=${(event) => dropped(shell, event, "")}>${inside(shell, tree(shelved.folders, shelved.files))}</ui-group>`;
  return html`<ui-drop class="scroll" label=${t("Drop to add")} ?disabled=${Boolean(shell.uploading)} @files=${(event) => added(shell, [...event.target.files], "")}>
    ${uploading(shell)}${list}</ui-drop>`;
}

export const addButton = (shell) => adder(shell, "", t("Add files"));

// What fills the middle: a PDF at the width of its page, a picture as large as there is room, a text as text.
function body(doc) {
  if (doc.loading) return html`<div class="view"></div>`;
  if (doc.picture) return html`<div class="view picture"><img src=${doc.picture} alt=${doc.title}></div>`;
  if (doc.pdf) return html`<iframe class="view" src=${`${doc.pdf}#view=FitH&navpanes=0`} title=${doc.title}></iframe>`;
  if (doc.none) return html`<div class="view"><ui-empty heading=${t("This file cannot be shown here.")} text=${t("Agents can still read it.")}></ui-empty></div>`;
  return html`<div class="view text"><pre>${doc.text}</pre>${doc.text.length >= WHOLE_TEXT ? html`<small>${t("Only the beginning is shown.")}</small>` : nothing}</div>`;
}

async function remove(shell, doc) {
  const asked = await sure(shell, t("Remove this file?"), { detail: t("Files keep no versions: it is gone afterwards."), yes: t("Remove"), no: t("Cancel"), bad: true });
  if (asked && await shell.run("file-remove", [], { file: doc.name }) !== false) shell.host.back("f");
}

async function moved(shell, doc, to) {
  const done = await shell.run("file-move", [], { file: doc.name, to });
  const now = String(done || "").match(/ is now (.+)$/);
  if (now) shell.host.go(`f/${encodeURIComponent(now[1])}`, { replace: true });
}

// The folders a file may be put into: the top and every folder.
const places = (shell) => [["", t("Top level")], ...(shell.shelved?.folders || []).map((folder) => [folder, folder])];

// A new folder at the side: it is made at once and stays, empty or not.
export function filing(shell) {
  if (!shell.filing) return nothing;
  const close = () => { shell.filing = false; shell.problem = ""; };
  const done = async (event) => {
    const field = event.currentTarget.closest(".adding").querySelector("ui-input");
    if (field.check() && await shell.run("file-folder-add", [], { folder: field.value }) !== false) close();
  };
  return html`<div class="adding" @enter=${done}><ui-input required label=${t("Folder or Folder/Subfolder")} placeholder=${t("Folder or Folder/Subfolder")}></ui-input>
    <div><ui-button kind="quiet" @click=${close}>${t("Cancel")}</ui-button><ui-button kind="filled" @click=${done}>${t("Add")}</ui-button></div></div>`;
}

const back = (shell) => html`<ui-button icon class="back" label=${t("Back")} @click=${() => shell.host.back("f")}>${icon("back")}</ui-button>`;

// The middle while the files are shown: the open file, or the way to the first one.
export function shelfMain(shell) {
  const doc = shell.doc;
  if (!doc) return html`<section class="main wide"><header class="bar">${back(shell)}<span></span><span class="tools">${chatButton(shell)}</span></header>
    <ui-empty heading=${t("Choose a file or add one.")} text=${t("Files are the context as it came: contracts, price lists, pictures. Every app's agent reads them.")}>
    ${addButton(shell)}</ui-empty></section>`;
  const open = doc.pdf || doc.picture;
  return html`<section class="main wide doc"><header class="filebar">${back(shell)}<h1 title=${doc.name}>${doc.title}</h1>
    <span class="tools">${shell.shelved ? html`<ui-select label=${t("Folder")} .options=${places(shell)} .value=${parentOf(doc.name)} @change=${(event) => moved(shell, doc, event.target.value)}></ui-select>` : nothing}
      ${open ? html`<ui-button icon label=${t("Open in a new tab")} @click=${() => window.open(open, "_blank", "noopener")}>${icon("external")}</ui-button>` : nothing}
      <ui-button icon kind="bad" label=${t("Remove file")} @click=${() => remove(shell, doc)}>${icon("trash")}</ui-button>${chatButton(shell)}</span></header>
    ${body(doc)}</section>`;
}
