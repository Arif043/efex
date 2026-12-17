// The files of the context: documents as they came (a contract, a price list, a picture), beside the notes. At
// the side the folders and files of one folder, with the way to add files (a button, or dropped onto the list);
// in the middle the file that is open, shown as the browser can (a picture, a PDF, the start of a text), with
// where it lies and the way to remove it. Files keep no versions: a removed file is gone, so that is asked first.
// The address of an open file is "f/<its name>"; the folder at the side follows it.
import { browser } from "../../kit/server.js";
import { html, nothing } from "../../kit/vendor/lit.js";
import { sure } from "../../ui/ask.js";
import { chatButton } from "./chat.js";
import { icon } from "./icons.js";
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

  async listed(folder) {
    const answer = await this.server.fetch(`${this.base}api/files?folder=${encodeURIComponent(folder)}`);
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

// Reads the folder at the side and, when the address names one, the file in the middle.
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
  shell.shelved = { folder: shell.at, ...(await shell.shelf.listed(shell.at)) };
}

// Files chosen or dropped go into the folder at the side, one after the other. The last one is opened.
async function added(shell, files) {
  shell.problem = "";
  let last = "";
  for (const file of files) {
    shell.adding = { name: file.name };
    last = await shell.shelf.add(file, shell.at).catch((error) => { shell.problem = `${file.name}: ${error.message}`; return last; });
  }
  shell.adding = null;
  if (last) shell.host.go(`f/${encodeURIComponent(last)}`);
  else await browse(shell).catch(() => {});
}

function choose(shell) {
  const input = Object.assign(document.createElement("input"), { type: "file", multiple: true });
  input.addEventListener("change", () => added(shell, [...input.files]));
  input.click();
}

function listed(shell) {
  const { shelved, at } = shell;
  if (!shelved) return nothing;
  const into = (entry) => html`<ui-row press label=${entry.title} @click=${() => { shell.at = entry.name; browse(shell).catch(() => {}); }}>${lead(icon("folder"))}</ui-row>`;
  const file = (entry) => html`<ui-row label=${entry.title} detail=${sized(entry.size)} href=${shell.host.link(`f/${encodeURIComponent(entry.name)}`)}
    ?current=${entry.name === fileOf(shell)}>${lead(icon("file"))}</ui-row>`;
  const up = at ? html`<ui-row press label=${parentOf(at) ? titleOf(parentOf(at)) : t("All files")} @click=${() => { shell.at = parentOf(at); browse(shell).catch(() => {}); }}>${lead(icon("back"))}</ui-row>` : nothing;
  const empty = !shelved.folders.length && !shelved.files.length;
  return html`${at ? html`<ui-group>${up}</ui-group>` : nothing}
    ${empty ? html`<ui-empty heading=${t(at ? "Nothing here." : "No file yet.")} text=${t("Drop files here or add them with +.")}></ui-empty>`
      : html`<ui-group heading=${at ? titleOf(at) : nothing}>${shelved.folders.map(into)}${shelved.files.map(file)}</ui-group>`}`;
}

// The side while the files are shown: what lies in one folder, and the way to add more.
export function shelfSide(shell) {
  const busy = shell.adding ? html`<ui-note role="status">${t("Adding")} ${shell.adding.name} …</ui-note>` : nothing;
  return html`<ui-drop class="scroll" label=${t("Drop to add")} ?disabled=${Boolean(shell.adding)} @files=${(event) => added(shell, [...event.target.files])}>
    ${busy}${listed(shell)}</ui-drop>`;
}

export const addButton = (shell) => html`<ui-button icon label=${t("Add files")} @click=${() => choose(shell)}>${icon("plus")}</ui-button>`;

function body(doc) {
  if (doc.loading) return nothing;
  if (doc.picture) return html`<img src=${doc.picture} alt=${doc.title}>`;
  if (doc.pdf) return html`<iframe src=${doc.pdf} title=${doc.title}></iframe>`;
  if (doc.none) return html`<ui-empty heading=${t("This file cannot be shown here.")} text=${t("Agents can still read it.")}></ui-empty>`;
  return html`<pre>${doc.text}</pre>${doc.text.length >= WHOLE_TEXT ? html`<small>${t("Only the beginning is shown.")}</small>` : nothing}`;
}

async function remove(shell, doc) {
  const asked = await sure(shell, t("Remove this file?"), { detail: t("Files keep no versions: it is gone afterwards."), yes: t("Remove"), no: t("Cancel"), bad: true });
  if (asked && await shell.run("file-remove", [], { file: doc.name }) !== false) shell.host.go("f");
}

async function moved(shell, doc, to) {
  const done = await shell.run("file-move", [], { file: doc.name, to });
  const now = String(done || "").match(/ is now (.+)$/);
  if (now) shell.host.go(`f/${encodeURIComponent(now[1])}`);
}

// The folders a file may be put into: the top and every folder the side has seen so far.
function places(shell, doc) {
  const known = new Set(["", parentOf(doc.name), ...(shell.shelved?.folders || []).map((entry) => entry.name)]);
  return [...known].sort().map((folder) => [folder, folder || t("Top level")]);
}

// A new folder at the side. It is there for good once a file is added to it.
export function filing(shell) {
  if (!shell.filing) return nothing;
  const close = () => { shell.filing = false; shell.problem = ""; };
  const done = (event) => {
    const field = event.currentTarget.closest(".adding").querySelector("ui-input");
    if (!field.check()) return;
    shell.at = [shell.at, ...field.value.split("/").map((part) => part.trim()).filter(Boolean)].filter(Boolean).join("/");
    close();
    browse(shell).catch((error) => { shell.problem = error.message; });
  };
  return html`<div class="adding" @enter=${done}><ui-input required label=${t("Folder or Folder/Subfolder")} placeholder=${t("Folder or Folder/Subfolder")}></ui-input>
    <div><ui-button kind="quiet" @click=${close}>${t("Cancel")}</ui-button><ui-button kind="filled" @click=${done}>${t("Add")}</ui-button></div></div>`;
}

const bar = (shell) => html`<header class="bar"><ui-button icon class="back" label=${t("Back")} @click=${() => shell.host.go("f")}>${icon("back")}</ui-button><span></span>
  <span class="tools">${chatButton(shell)}</span></header>`;

// The middle while the files are shown: the open file, or the way to the first one.
export function shelfMain(shell) {
  const doc = shell.doc;
  if (!doc) return html`<section class="main wide">${bar(shell)}<ui-empty heading=${t("Choose a file or add one.")} text=${t("Files are the context as it came: contracts, price lists, pictures. Every app's agent reads them.")}>
    ${addButton(shell)}</ui-empty></section>`;
  return html`<section class="main wide">${bar(shell)}<div class="page"><article class="sheet doc">
    <h1>${doc.title}</h1>
    <div class="where"><ui-select label=${t("Folder")} .options=${places(shell, doc)} .value=${parentOf(doc.name)} @change=${(event) => moved(shell, doc, event.target.value)}></ui-select>
      <ui-button kind="bad" @click=${() => remove(shell, doc)}>${t("Remove file")}</ui-button></div>
    ${body(doc)}</article></div></section>`;
}
