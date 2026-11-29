// The app "Files": what the apps keep as files, in one place. Every app that has files is a place at the
// top, as in the files app of a phone. Nothing is made here; a file is shown, and a text the app lets be
// changed can be changed. Everything goes through the app that keeps the file.
import { checked } from "../kit/session.js";
import { html, nothing } from "../kit/vendor/lit.js";
import { appIcon, icon } from "./icons.js";
import { language, t } from "./texts.js";

const WHOLE_TEXT = 64000;  // a longer text comes back only in part: it is shown, never saved over the whole
const titles = new Map();  // "app/folder" -> what people call it, learned from the listings
const spoken = (title) => (title && typeof title === "object" ? title[language] || title.en : title);
const there = (shell) => shell.data.apps.filter((app) => app.files);
const sized = (bytes) => (bytes < 1000 ? `${bytes} B` : bytes < 1e6 ? `${Math.round(bytes / 1000)} KB` : `${(bytes / 1e6).toFixed(1)} MB`);

function asked(shell, app, path, body) {
  return fetch(`${shell.host.base}${app.base}api/${path}`, { method: body ? "POST" : "GET", body: body && JSON.stringify(body),
    headers: body ? { "Content-Type": "application/json" } : {} }).then(checked);
}

// Reads the place the address names: none, an app, or a folder of an app.
export async function browse(shell) {
  const [, name, folder = ""] = shell.path.split("/");
  const app = shell.data?.apps.find((entry) => entry.name === name && entry.files);
  if (!app) return void (shell.shelf = null);
  const answer = await asked(shell, app, `files?folder=${encodeURIComponent(decodeURIComponent(folder))}`);
  const found = await answer.json();
  if (!answer.ok) return void (shell.problem = found.error);
  for (const entry of found.folders) titles.set(`${name}/${entry.name}`, spoken(entry.title));
  shell.shelf = { app, folder: decodeURIComponent(folder), ...found };
}

// What a file is shown as: a picture or a PDF by its address, a text as text, or nothing to show.
async function shown(answer, file) {
  if (answer.status === 404 && file.editable) return { text: "" };  // not written yet
  if (!answer.ok) return { none: true };
  const kind = (answer.headers.get("Content-Type") || "").split(";")[0];
  if (kind === "text/plain") return { text: await answer.text() };
  return { [kind === "application/pdf" ? "pdf" : "picture"]: URL.createObjectURL(await answer.blob()) };
}

async function open(shell, file) {
  const answer = await asked(shell, shell.shelf.app, "files/open", { name: file.name });
  const whole = file.size <= WHOLE_TEXT;
  shell.doc = { ...file, title: spoken(file.title), editable: file.editable && whole, cut: !whole, ...(await shown(answer, file)) };
}

async function save(shell, event) {
  event.preventDefault();
  const answer = await asked(shell, shell.shelf.app, "files/save", { name: shell.doc.name, text: event.currentTarget.elements.text.value });
  if (!answer.ok) return void (shell.problem = (await answer.json()).error);
  shell.doc = null;
  browse(shell);
}

function body(doc) {
  if (doc.picture) return html`<img src=${doc.picture} alt=${doc.title}>`;
  if (doc.pdf) return html`<iframe src=${doc.pdf} title=${doc.title}></iframe>`;
  if (doc.none) return html`<p class="empty">${t("This file cannot be shown here.")}</p>`;
  const cut = doc.cut ? html`<p class="foot">${t("Only the beginning is shown.")}</p>` : nothing;
  return doc.editable ? html`<textarea name="text" rows="14" aria-label=${doc.title} .value=${doc.text}></textarea>` : html`<pre>${doc.text}</pre>${cut}`;
}

export function fileSheet(shell) {
  const { doc } = shell;
  if (!doc) return nothing;
  const close = () => { shell.doc = null; shell.problem = ""; };
  return html`<dialog class="sheet doc" @close=${close}><form @submit=${(event) => save(shell, event)}>
    <header><button type="button" class="quiet" @click=${close}>${t(doc.editable ? "Cancel" : "Close")}</button><b>${doc.title}</b>
      ${doc.editable ? html`<button class="quiet strong">${t("Save")}</button>` : html`<span></span>`}</header>
    ${shell.problem ? html`<p class="error">${shell.problem}</p>` : nothing}${body(doc)}</form></dialog>`;
}

const row = (lead, title, detail, more) => html`${lead}<div class="what">${title}${detail ? html`<small>${detail}</small>` : nothing}</div>${more}`;

function places(shell) {
  const apps = there(shell);
  const rows = apps.map((app) => html`<a class="cell" href=${shell.host.link(`_files/${app.name}`)}>${row(appIcon(app, "small"), app.title, "", icon("chevron"))}</a>`);
  return html`<h1>${t("Files")}</h1>${apps.length ? html`<section class="group"><div class="cells">${rows}</div></section>`
    : html`<div class="empty"><b>${t("No app keeps files.")}</b></div>`}`;
}

function inside(shell) {
  const { app, folder, folders, files } = shell.shelf;
  const up = folder ? `_files/${app.name}` : "_files";
  const into = (entry) => html`<a class="cell" href=${shell.host.link(`_files/${app.name}/${encodeURIComponent(entry.name)}`)}>
    ${row(icon("folder"), spoken(entry.title), "", icon("chevron"))}</a>`;
  const file = (entry) => html`<button class="cell file" @click=${() => open(shell, entry)}>
    ${row(icon("file"), spoken(entry.title), [sized(entry.size), entry.modified].filter(Boolean).join(" · "), entry.editable ? icon("pencil") : nothing)}</button>`;
  const empty = !folders.length && !files.length;
  return html`<a class="up" href=${shell.host.link(up)}>${icon("back")}${folder ? app.title : t("Files")}</a>
    <h1>${folder ? titles.get(`${app.name}/${folder}`) || folder : app.title}</h1>
    ${empty ? html`<div class="empty"><b>${t("Nothing here.")}</b></div>` : html`<section class="group"><div class="cells">${folders.map(into)}${files.map(file)}</div></section>`}`;
}

export function files(shell) {
  const named = shell.path.split("/")[1];
  return shell.shelf && shell.shelf.app.name === named ? inside(shell) : named ? html`<h1>${t("Files")}</h1>` : places(shell);
}
