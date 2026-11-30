// The app "Files": what the apps keep as files, in one place. Every app that has files is a place at the
// top, as in the files app of a phone. A file is a document someone put into an app; it is shown here and
// never made or changed. A text an app works with lies in its database and is no file.
import { checked } from "../kit/session.js";
import { html, nothing } from "../kit/vendor/lit.js";
import { appIcon, icon } from "./icons.js";
import { language, t } from "./texts.js";

const WHOLE_TEXT = 64000;  // of a longer text only the beginning comes back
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
async function shown(answer) {
  if (!answer.ok) return { none: true };
  const kind = (answer.headers.get("Content-Type") || "").split(";")[0];
  if (kind === "text/plain") return { text: await answer.text() };
  return { [kind === "application/pdf" ? "pdf" : "picture"]: URL.createObjectURL(await answer.blob()) };
}

async function open(shell, file) {
  const answer = await asked(shell, shell.shelf.app, "files/open", { name: file.name });
  shell.doc = { ...file, title: spoken(file.title), cut: file.size > WHOLE_TEXT, ...(await shown(answer)) };
}

function body(doc) {
  if (doc.picture) return html`<img src=${doc.picture} alt=${doc.title}>`;
  if (doc.pdf) return html`<iframe src=${doc.pdf} title=${doc.title}></iframe>`;
  if (doc.none) return html`<ui-empty heading=${t("This file cannot be shown here.")}></ui-empty>`;
  return html`<pre>${doc.text}</pre>${doc.cut ? html`<p class="foot">${t("Only the beginning is shown.")}</p>` : nothing}`;
}

export function fileSheet(shell) {
  const { doc } = shell;
  if (!doc) return nothing;
  const close = () => { shell.doc = null; };
  return html`<ui-sheet class="doc" wide open heading=${doc.title} @close=${close}>${body(doc)}
    <ui-button slot="end" @click=${close}>${t("Close")}</ui-button></ui-sheet>`;
}

const lead = (drawing) => html`<span slot="lead">${drawing}</span>`;

function places(shell) {
  const apps = there(shell);
  const rows = apps.map((app) => html`<ui-row label=${app.title} href=${shell.host.link(`_files/${app.name}`)}>${lead(appIcon(app, "small"))}</ui-row>`);
  return html`<h1>${t("Files")}</h1>${apps.length ? html`<ui-group>${rows}</ui-group>` : html`<ui-empty heading=${t("No app keeps files.")}></ui-empty>`}`;
}

function inside(shell) {
  const { app, folder, folders, files } = shell.shelf;
  const up = folder ? `_files/${app.name}` : "_files";
  const into = (entry) => html`<ui-row label=${spoken(entry.title)} href=${shell.host.link(`_files/${app.name}/${encodeURIComponent(entry.name)}`)}>${lead(icon("folder"))}</ui-row>`;
  const file = (entry) => html`<ui-row press label=${spoken(entry.title)} detail=${[sized(entry.size), entry.modified].filter(Boolean).join(" · ")}
    @click=${() => open(shell, entry)}>${lead(icon("file"))}</ui-row>`;
  const empty = !folders.length && !files.length;
  return html`<a class="up" href=${shell.host.link(up)}>${icon("back")}${folder ? app.title : t("Files")}</a>
    <h1>${folder ? titles.get(`${app.name}/${folder}`) || folder : app.title}</h1>
    ${empty ? html`<ui-empty heading=${t("Nothing here.")}></ui-empty>` : html`<ui-group>${folders.map(into)}${files.map(file)}</ui-group>`}`;
}

export function files(shell) {
  const named = shell.path.split("/")[1];
  return shell.shelf && shell.shelf.app.name === named ? inside(shell) : named ? html`<h1>${t("Files")}</h1>` : places(shell);
}
