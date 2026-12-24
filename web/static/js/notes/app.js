// The context of the workspace as a module: mount(target, host) draws it into one element and keeps to it. It
// is one element, <notes-app>, written with Lit. Its notes: all notes at the side, one note in the middle
// (written or read) with the graph of its neighbourhood beside it, or the graph of everything. Its files
// (shelf.js): one folder at the side, the file that is open in the middle. The workspace
// mounts it like an app (home.js, NOTES); its calls go to the workspace's own server.
import { browser } from "../../kit/server.js";
import { LitElement, html, nothing } from "../../kit/vendor/lit.js";
import { linkStyles, tokens } from "../../ui/all.js";
import { Api, idIn } from "./api.js";
import "./past.js";
import { agentMain, chatPart, inAgent, keep, wasOpen } from "./chat.js";
import { Embeds } from "./embeds.js";
import { main } from "./note.js";
import { Shelf, browse, fileOf, inFiles, shelfMain } from "./shelf.js";
import { sidebar } from "./sidebar.js";
import { reading } from "./styles-reading.js";
import { side } from "./styles-side.js";
import { styles } from "./styles.js";
import { language, t } from "./texts.js";

const NARROW = 700;        // the width of the app from which it is one column (styles.js)
const SAVE_MS = 900;      // typing rests this long before the note is saved
const FRESH = { id: "", text: "", state: "saved" };
const STATE = { state: true };

export class NotesApp extends LitElement {
  static styles = [tokens, linkStyles, styles, reading, side];
  static properties = { host: { attribute: false }, ctx: STATE, notes: STATE, note: STATE, graph: STATE, path: STATE, problem: STATE,
    mode: STATE, issues: STATE, checking: STATE, filterText: STATE, query: STATE, found: STATE, adding: STATE, draft: STATE, offers: STATE, sought: STATE, alone: STATE, missing: STATE,
    folders: STATE, closed: STATE, foldering: STATE, renaming: STATE, chatting: STATE, narrow: STATE, past: STATE,
    shelved: STATE, doc: STATE, at: STATE, adding: STATE, filing: STATE, shut: STATE, uploading: STATE };

  constructor() {
    super();
    Object.assign(this, { ctx: null, notes: [], note: null, graph: { nodes: [], lines: [] }, path: "", problem: "", mode: "read",
      issues: [], checking: false, filterText: "", query: "", found: null, adding: null, draft: FRESH, offers: [], sought: "", alone: true, missing: true,
      folders: [], closed: new Set(), foldering: false, renaming: "", chatting: wasOpen(), past: "",
      shelved: null, doc: null, at: "", adding: null, filing: false, shut: new Set(), uploading: null });
  }

  connectedCallback() {
    super.connectedCallback();
    this.api = new Api(this.host.base, this.host.server);
    this.shelf = new Shelf(this.host.base, this.host.server);
    this.embeds = new Embeds(this.api, () => this.requestUpdate());
    this.path = this.host.path();
    this.host.onPath(() => { this.leave(); Object.assign(this, { path: this.host.path(), problem: "", offers: [] }); this.load().catch(() => {}); });
    this.load().catch((error) => { this.problem = error.message; });
    this.unwatch = this.host.server.watch(this.host.base, () => this.load().catch(() => {}));  // the host says when a note changed
    this.sized = new ResizeObserver(() => { this.narrow = this.clientWidth <= NARROW; });  // where room is short the tabs show icons only
    this.sized.observe(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.leave();
    this.unwatch?.();
    this.sized?.disconnect();
  }

  // The id of the note the address names, "" for none.
  get id() {
    const [place, id] = this.path.split("/");
    return place === "n" ? id || "" : "";
  }

  async load() {
    const id = this.id;
    const [all, note, graph] = await Promise.all([this.api.get("notes"), id ? this.api.get(`notes/${id}`).catch(() => null) : null, this.api.get("graph")]);
    this.ctx = { initialized: Boolean(all.initialized), root: all.root };
    if (!all.initialized) return;
    this.embeds.clear();
    Object.assign(this, { notes: all.notes, issues: all.issues ?? null, folders: all.folders, graph });
    if (id === this.id) this.note = note;
    if (inFiles(this)) await browse(this);
  }

  // A command of the workspace. Resolves to what it printed, or false; what went wrong is shown.
  async run(command, positional = [], options = {}, stdin = "") {
    this.problem = "";
    const done = await this.api.run(command, positional, options, stdin).catch((error) => { this.problem = error.message; return false; });
    await this.load().catch(() => {});
    return done;
  }

  // Opens a folder at the side, or closes it.
  fold(path) {
    const closed = new Set(this.closed);
    if (!closed.delete(path)) closed.add(path);
    this.closed = closed;
  }

  // Opens the chat with the agent beside the notes, or closes it. The browser remembers which.
  talk(open) {
    this.chatting = open;
    keep(open);
  }

  show(mode) {
    this.mode = mode;
  }

  // What was typed: kept at once, saved when the typing rests.
  typed(area) {
    this.draft = { id: this.id, text: area.value, state: "unsaved" };
    this.offer(area);
    clearTimeout(this.saving);
    this.saving = setTimeout(() => this.save(), SAVE_MS);
  }

  async save() {
    const { id, text } = this.draft;
    if (!id || this.draft.state === "saved") return;
    this.draft = { ...this.draft, state: "saving" };
    const done = await this.api.run("note-write", [id], {}, text).then(() => true, (error) => { this.problem = error.message; return false; });
    if (this.draft.id === id && this.draft.text === text) this.draft = { id, text, state: done ? "saved" : "unsaved" };
    await this.load().catch(() => {});
  }

  // Before another note is shown: what was typed is saved, nothing of it is carried over.
  leave() {
    clearTimeout(this.saving);
    if (this.draft.state !== "saved") this.save();
  }

  forget() {
    this.draft = FRESH;
  }

  offer(area) {
    const begun = area.value.slice(0, area.selectionStart).match(/\[\[([^\]\n|]*)$/);
    const typed = begun ? begun[1].toLowerCase() : null;
    this.offers = typed === null ? [] : this.notes.filter((note) => note.id !== this.id && note.title.toLowerCase().includes(typed)).slice(0, 6);
  }

  search(words) {
    this.query = words;
    clearTimeout(this.searching);
    if (!words.trim()) return void (this.found = null);
    this.searching = setTimeout(async () => { this.found = (await this.api.call("search", { text: words }).catch(() => ({ notes: [] }))).notes; }, 250);
  }

  // Writes the note a link names that leads to nothing yet, and opens it.
  async create(title) {
    const done = await this.run("note-add", [], { title }, "");
    if (done === false) return;
    this.mode = "write";
    this.host.go(`n/${idIn(done)}`);
  }

  // A new title. The id of a note comes from its title, so the address follows the note.
  async retitle(note, title) {
    clearTimeout(this.saving);
    await this.save();
    const done = await this.run("note-rename", [note.id], { title });
    if (done === false) return;
    this.forget();
    this.host.go(`n/${idIn(done)}`);
  }

  welcome() {
    return html`<ui-empty class="welcome" heading=${t("This workspace has no context yet.")} text=${this.ctx.root || ""}>
      <ui-button kind="filled" @click=${() => this.run("link")}>${t("Create context")}</ui-button></ui-empty>`;
  }

  render() {
    if (!this.ctx) return html`<div class="wissen">${this.problem ? html`<ui-note kind="bad">${this.problem}</ui-note>` : nothing}</div>`;
    const at = inAgent(this) ? "note" : inFiles(this) ? (fileOf(this) ? "note" : "list") : this.id || this.mode === "graph" ? "note" : "list";
    const note = this.problem ? html`<ui-note class="toast" kind="bad" role="alert">${this.problem}</ui-note>` : nothing;
    const beside = this.chatting && this.ctx.initialized && !inAgent(this);
    const middle = inAgent(this) ? agentMain(this) : inFiles(this) ? shelfMain(this) : main(this);
    return html`<div class="wissen at-${at} ${beside ? "chatting" : ""}" lang=${language}>${this.ctx.initialized ? [sidebar(this), middle] : this.welcome()}${beside ? chatPart(this) : nothing}${note}
      <notes-past .api=${this.api} .note=${this.note} what=${this.past} @close=${() => { this.past = ""; }} @changed=${() => this.load().catch(() => {})}></notes-past></div>`;
  }
}

if (!customElements.get("notes-app")) customElements.define("notes-app", NotesApp);

// target: an element or a shadow root. host: where the app is served, its part of the address, and the server it
// asks (kit/server.js; the browser's if none is given).
export function mount(target, host) {
  target.replaceChildren(Object.assign(document.createElement("notes-app"), { host: { server: browser, ...host } }));
}
