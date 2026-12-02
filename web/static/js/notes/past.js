// The past of the knowledge base: the versions kept of one note, each with who it was and what it changed, and
// the notes that were removed. A note is put back to a version, a removed one is brought back; going back is a
// version too, so nothing is lost by it. It is the element <notes-past>: what="note" for the versions of `note`,
// what="removed" for the notes that are gone. It says "close" when it is left and "changed" after a note came back.
import { LitElement, css, html, nothing } from "../../kit/vendor/lit.js";
import { sure } from "../../ui/ask.js";
import { language, t } from "./texts.js";

const SHORT = 12;  // letters of a version's name that are enough to name it
const when = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
const WHO = { agent: "Agent of the workspace", outside: "Changed outside the workspace" };
// What a version did, from the words the command left with it.
const KINDS = [[/ added: /, "Added"], [/ written: /, "Changed"], [/ is now called: /, "Renamed"], [/ lies in /, "Moved"], [/ put back to /, "Put back"],
  [/ is there again: /, "Brought back"], [/^Changed outside/, "Changed"], [/^Note removed: /, "Removed"]];
// The first version of all is the knowledge base as it was when its past began: nobody changed anything in it.
const kindOf = (entry) => t(entry.first ? "First version" : (KINDS.find(([pattern]) => pattern.test(entry.what)) || [0, "Changed"])[1]);
const by = (entry) => [when.format(new Date(entry.time)), entry.first ? "" : WHO[entry.who] ? t(WHO[entry.who]) : entry.who].filter(Boolean).join(" · ");

export class NotesPast extends LitElement {
  // api: the calls to the workspace. what: "note", "removed" or "" for closed. note: the note whose versions are shown.
  // versions, gone: what was read. shown: the version that is looked at. problem: what went wrong last.
  static properties = { api: { attribute: false }, what: {}, note: { attribute: false }, versions: { state: true }, gone: { state: true },
    shown: { state: true }, problem: { state: true } };
  static styles = css`
    :host { display: contents; }
    pre { margin: 0; padding: 10px 12px; max-height: 42vh; overflow: auto; border-radius: var(--ui-radius); background: var(--ui-control);
      font: 0.8rem/1.5 ui-monospace, "SF Mono", Menlo, monospace; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; scrollbar-width: none; }
    pre::-webkit-scrollbar { display: none; }
    .add { color: light-dark(#0a6b2d, #6fdc8c); }
    .del { color: var(--ui-bad); text-decoration: line-through; text-decoration-color: color-mix(in srgb, currentColor 45%, transparent); }
    p { margin: 0; color: var(--ui-muted); font: var(--ui-size)/1.4 var(--ui-font); }`;

  constructor() {
    super();
    Object.assign(this, { what: "", note: null, versions: null, gone: null, shown: null, problem: "" });
  }

  updated(changed) {
    if (changed.has("what") && this.what) this.look();
  }

  async look() {
    Object.assign(this, { versions: null, gone: null, shown: null, problem: "" });
    const read = this.what === "note" ? this.api.get(`notes/${this.note.id}/versions`) : this.api.get("removed-notes");
    const found = await read.catch((error) => { this.problem = error.message; return {}; });
    Object.assign(this, { versions: found.versions || [], gone: found.notes || [] });
  }

  async show(entry) {
    this.shown = await this.api.get(`notes/${this.note.id}/versions/${entry.version.slice(0, SHORT)}`).catch((error) => { this.problem = error.message; return null; });
  }

  // Runs a command that brings something back; true if it ran.
  async back(positional, options) {
    this.problem = "";
    const ran = await this.api.run("note-restore", positional, options).then(() => true, (error) => { this.problem = error.message; return false; });
    if (ran) this.dispatchEvent(new CustomEvent("changed", { bubbles: true, composed: true }));
    return ran;
  }

  async putBack() {
    const asked = { detail: t("The note as it is now stays a version: you can come back to it."), yes: t("Put back"), no: t("Cancel") };
    if (await sure(this, t("Put the note back to this version?"), asked) && await this.back([this.note.id], { to: this.shown.version.slice(0, SHORT) })) this.look();
  }

  // What a version changed: lines that went and lines that came; where it changed nothing of the text, what it said.
  get one() {
    const { shown } = this;
    const lines = (shown.changed || "").split("\n").filter((line) => line.trim());
    const drawn = lines.length ? lines.map((line) => html`<span class=${line[0] === "+" ? "add" : line[0] === "-" ? "del" : ""}>${line.slice(1) || " "}\n</span>`) : shown.content;
    return html`<ui-group heading=${`${kindOf(shown)} · ${by(shown)}`}><ui-row wide><pre>${drawn}</pre></ui-row>
      <ui-row><ui-button kind="quiet" @click=${() => { this.shown = null; }}>${t("All versions")}</ui-button>
        ${shown.version === this.versions[0]?.version ? nothing : html`<ui-button kind="filled" @click=${this.putBack}>${t("Put back to this version")}</ui-button>`}</ui-row></ui-group>`;
  }

  get list() {
    if (this.what === "removed") {
      const rows = this.gone.map((entry) => html`<ui-row label=${entry.title} detail=${[entry.folder, by(entry)].filter(Boolean).join(" · ")}>
        <ui-button kind="quiet" @click=${async () => { if (await this.back([entry.title], {})) this.look(); }}>${t("Bring back")}</ui-button></ui-row>`);
      return html`<ui-group foot=${t("A note that is brought back is there again as it last was, in its folder.")}>
        ${rows.length ? rows : html`<ui-row label=${t("No note was removed.")}></ui-row>`}</ui-group>`;
    }
    const rows = this.versions.map((entry, index) => html`<ui-row press label=${kindOf(entry)} detail=${by(entry)} @click=${() => this.show(entry)}>${index ? nothing : t("now")}</ui-row>`);
    return html`<ui-group foot=${t("Every change of this note, the newest first. Choose one to see what it changed.")}>
      ${rows.length ? rows : html`<ui-row label=${t("No version is kept of this note yet.")}></ui-row>`}</ui-group>`;
  }

  render() {
    if (!this.what) return nothing;
    const heading = this.what === "note" ? `${t("History")}: ${this.note.title}` : t("Removed notes");
    const body = this.versions === null ? html`<p>${t("Reading")}…</p>` : this.shown ? this.one : this.list;
    return html`<ui-sheet open heading=${heading} @close=${() => this.dispatchEvent(new CustomEvent("close"))}>
      ${this.problem ? html`<ui-note kind="bad">${this.problem}</ui-note>` : nothing}${body}
      <ui-button slot="end" @click=${() => this.dispatchEvent(new CustomEvent("close"))}>${t("Close")}</ui-button></ui-sheet>`;
  }
}

if (!customElements.get("notes-past")) customElements.define("notes-past", NotesPast);
