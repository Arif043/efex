// The app "Files": what the apps keep as files, in one place. Every app that has files is a place at the
// top, as in the files app of a phone. A file is a document someone put into an app; it is shown here and
// never made or changed. A text an app works with lies in its database and is no file. It is the element
// <aios-files>, which asks each app itself for what it keeps.
import { checked } from "../kit/session.js";
import { css, html, nothing } from "../kit/vendor/lit.js";
import { Page } from "./page.js";
import { iconStyles, pageStyles } from "./styles-page.js";
import { appIcon, icon } from "./icons.js";
import { entered } from "./lead.js";
import { language, t } from "./texts.js";

const WHOLE_TEXT = 64000;  // of a longer text only the beginning comes back
const titles = new Map();  // "app/folder" -> what people call it, learned from the listings
const spoken = (title) => (title && typeof title === "object" ? title[language] || title.en : title);
const sized = (bytes) => (bytes < 1000 ? `${bytes} B` : bytes < 1e6 ? `${Math.round(bytes / 1000)} KB` : `${(bytes / 1e6).toFixed(1)} MB`);

const lead = (drawing) => html`<span slot="lead">${drawing}</span>`;
const shelfStyles = css`
.up { display: inline-flex; align-items: center; gap: 2px; color: var(--accent); text-decoration: none; margin-bottom: -8px; cursor: pointer; justify-self: start; }
.doc img { max-width: 100%; max-height: 70dvh; border-radius: 10px; justify-self: center; }
.doc iframe { width: 100%; height: 70dvh; border: 0; border-radius: 10px; background: #fff; }
.doc pre { margin: 0; padding: 14px; border-radius: 10px; background: var(--panel); white-space: pre-wrap; overflow-wrap: anywhere; font: 0.9rem/1.5 ui-monospace, "SF Mono", Menlo, monospace; user-select: text; -webkit-user-select: text; }`;

// What a file is shown as: a picture or a PDF by its address, a text as text, or nothing to show.
async function shown(answer) {
  if (!answer.ok) return { none: true };
  const kind = (answer.headers.get("Content-Type") || "").split(";")[0];
  if (kind === "text/plain") return { text: await answer.text() };
  return { [kind === "application/pdf" ? "pdf" : "picture"]: URL.createObjectURL(await answer.blob()) };
}

function body(doc) {
  if (doc.picture) return html`<img src=${doc.picture} alt=${doc.title}>`;
  if (doc.pdf) return html`<iframe src=${doc.pdf} title=${doc.title}></iframe>`;
  if (doc.none) return html`<ui-empty heading=${t("This file cannot be shown here.")}></ui-empty>`;
  return html`<pre>${doc.text}</pre>${doc.cut ? html`<p class="foot">${t("Only the beginning is shown.")}</p>` : nothing}`;
}

export class AiosFiles extends Page {
  // apps: the apps of the workspace. path: the address, "_files[/app[/folder]]". shelf: the place that was read. doc: the file that is open.
  static properties = { ...Page.properties, apps: { attribute: false }, path: {}, shelf: { state: true }, doc: { state: true } };
  static styles = [pageStyles, iconStyles, shelfStyles];

  constructor() {
    super();
    Object.assign(this, { apps: [], path: "", shelf: null, doc: null });
  }

  updated(changed) {
    if ((changed.has("path") || changed.has("apps")) && this.path.split("/")[0] === "_files") this.browse();
  }

  asked(app, path, body) {
    return fetch(`${this.host.base}${app.base}api/${path}`, { method: body ? "POST" : "GET", body: body && JSON.stringify(body),
      headers: body ? { "Content-Type": "application/json" } : {} }).then(checked);
  }

  // Reads the place the address names: none, an app, or a folder of an app.
  async browse() {
    const [, name, folder = ""] = this.path.split("/");
    const app = this.apps.find((entry) => entry.name === name && entry.files);
    if (!app) return void (this.shelf = null);
    const answer = await this.asked(app, `files?folder=${encodeURIComponent(decodeURIComponent(folder))}`);
    const found = await answer.json();
    if (!answer.ok) return void (this.problem = found.error);
    for (const entry of found.folders) titles.set(`${name}/${entry.name}`, spoken(entry.title));
    this.shelf = { app, folder: decodeURIComponent(folder), ...found };
  }

  async open(file) {
    const answer = await this.asked(this.shelf.app, "files/open", { name: file.name });
    this.doc = { ...file, title: spoken(file.title), cut: file.size > WHOLE_TEXT, ...(await shown(answer)) };
  }

  get sheet() {
    const { doc } = this;
    if (!doc) return nothing;
    const close = () => { this.doc = null; };
    return html`<ui-sheet class="doc" wide open heading=${doc.title} @close=${close}>${body(doc)}
      <ui-button slot="end" @click=${close}>${t("Close")}</ui-button></ui-sheet>`;
  }

  get places() {
    const apps = this.apps.filter((app) => app.files);
    const rows = apps.map((app) => html`<ui-row label=${app.title} href=${this.host.link(`_files/${app.name}`)}>${lead(appIcon(app, "small"))}</ui-row>`);
    return html`<h1>${t("Files")}</h1>${apps.length ? html`<ui-group>${rows}</ui-group>` : html`<ui-empty heading=${t("No app keeps files.")}></ui-empty>`}`;
  }

  get inside() {
    const { app, folder, folders, files } = this.shelf;
    const up = folder ? `_files/${app.name}` : "_files";
    const into = (entry) => html`<ui-row label=${spoken(entry.title)} href=${this.host.link(`_files/${app.name}/${encodeURIComponent(entry.name)}`)}>${lead(icon("folder"))}</ui-row>`;
    const file = (entry) => html`<ui-row press label=${spoken(entry.title)} detail=${[sized(entry.size), entry.modified].filter(Boolean).join(" · ")}
      @click=${() => this.open(entry)}>${lead(icon("file"))}</ui-row>`;
    const empty = !folders.length && !files.length;
    return html`<a class="up" role="link" tabindex="0" @click=${() => this.host.go(up)} @keydown=${entered}>${icon("back")}${folder ? app.title : t("Files")}</a>
      <h1>${folder ? titles.get(`${app.name}/${folder}`) || folder : app.title}</h1>
      ${empty ? html`<ui-empty heading=${t("Nothing here.")}></ui-empty>` : html`<ui-group>${folders.map(into)}${files.map(file)}</ui-group>`}`;
  }

  render() {
    const named = this.path.split("/")[1];
    const page = this.shelf && this.shelf.app.name === named ? this.inside : named ? html`<h1>${t("Files")}</h1>` : this.places;
    return html`${page}${this.note}${this.sheet}`;
  }
}

if (!customElements.get("aios-files")) customElements.define("aios-files", AiosFiles);
