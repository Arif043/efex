// Spotlight: ⌘K (Ctrl+K elsewhere) or "/" anywhere in the workspace opens one field that finds notes of the
// knowledge base by their words, and the apps and pages of the workspace by their name. ↑ ↓ choose, ↩ opens,
// Esc closes. Opened while a text field has the cursor, ↩ on a note writes the link [[Title]] into that field where
// the cursor was, and ⌘↩ opens the note instead; ⇧↩ copies the link. Notes come from the workspace's own search (the same the knowledge base uses), apps from what
// the shell already knows. It is the element <aios-spotlight>; the shell hands it the host, the api and the apps.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { tokens } from "../ui/all.js";
import { AUTOMATIONS, FILES, INBOX, NOTES, RECORD, SETTINGS, USERS, VAULT } from "./home.js";
import { appIcon, icon } from "./icons.js";
import { iconStyles } from "./styles-page.js";
import { t } from "./texts.js";

const WAIT_MS = 180;     // typing rests this long before the notes are asked for
const MOST_NOTES = 8;
const MOST_APPS = 5;
const OWN = [NOTES, INBOX, AUTOMATIONS, FILES, VAULT, RECORD, USERS, SETTINGS];

// Whether the key opens the spotlight: ⌘K / Ctrl+K always, "/" only where nothing is being typed.
export function opens(event) {
  if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k") return true;
  if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return false;
  const typing = event.composedPath().some((el) => el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
  return !typing;
}

const TYPED = ["text", "search", "url", ""];

// The field that has the cursor, through the shadow roots of the apps: one a link can be written into, or null.
function field() {
  let at = document.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  const writable = at && !at.disabled && !at.readOnly && (at.tagName === "TEXTAREA" || (at.tagName === "INPUT" && TYPED.includes(at.getAttribute("type") || "")));
  return writable ? { element: at, start: at.selectionStart ?? at.value.length, end: at.selectionEnd ?? at.value.length } : null;
}

export const linked = (title) => `[[${title}]]`;

export class AiosSpotlight extends LitElement {
  static styles = [tokens, iconStyles, css`
    :host { position: fixed; inset: 0; z-index: 50; display: grid; justify-items: center; align-items: start; padding-top: min(18vh, 160px);
      background: rgb(0 0 0 / 0.22); text-shadow: none; }
    :host([hidden]) { display: none; }
    .box { width: min(640px, calc(100vw - 24px)); max-height: min(70vh, 560px); display: grid; grid-template-rows: auto 1fr auto; overflow: hidden;
      border-radius: 16px; border: 0.5px solid var(--glass-edge); color: var(--ink);
      background: color-mix(in srgb, var(--panel) 90%, transparent); backdrop-filter: blur(30px) saturate(1.8); -webkit-backdrop-filter: blur(30px) saturate(1.8);
      box-shadow: 0 24px 70px rgb(0 0 0 / 0.32), 0 1px 3px rgb(0 0 0 / 0.14); }
    input { font: inherit; font-size: 20px; color: inherit; background: none; border: 0; outline: none; padding: 16px 18px; width: 100%; box-sizing: border-box;
      border-bottom: 0.5px solid var(--glass-edge); }
    ul { list-style: none; margin: 0; padding: 6px; overflow: auto; }
    h3 { margin: 8px 10px 4px; font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
    li { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; align-items: center; padding: 8px 10px; border-radius: 10px; cursor: pointer; }
    li[aria-selected="true"] { background: var(--accent); color: var(--accent-ink, #fff); }
    li[aria-selected="true"] small { color: inherit; opacity: 0.85; }
    .app-icon { grid-row: span 2; width: 30px; height: 30px; border-radius: 8px; }
    .doc { grid-row: span 2; width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center; background: var(--accent-soft); color: var(--accent); }
    .doc svg { width: 18px; height: 18px; }
    b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    small { color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    p { margin: 14px 16px; color: var(--muted); }
    footer { display: flex; flex-wrap: wrap; gap: 4px 16px; padding: 8px 16px; border-top: 0.5px solid var(--glass-edge); font-size: 12px; color: var(--muted); }
    kbd { font: inherit; font-weight: 600; }
    @media (prefers-reduced-motion: no-preference) {
      .box { animation: in 140ms cubic-bezier(0.16, 1, 0.3, 1); }
      @keyframes in { from { opacity: 0; transform: scale(0.97) translateY(-6px); } }
    }`];

  static properties = { host: { attribute: false }, api: { attribute: false }, apps: { attribute: false },
    query: { state: true }, notes: { state: true }, chosen: { state: true }, said: { state: true } };

  constructor() {
    super();
    Object.assign(this, { apps: [], query: "", notes: [], chosen: 0, asked: 0 });
    this.hidden = true;
    this.addEventListener("click", (event) => { if (event.target === this) this.close(); });
  }

  show() {
    this.target = field();  // taken before the search field takes the cursor
    this.said = "";
    this.hidden = false;
    this.query = "";
    this.notes = [];
    this.chosen = 0;
    this.requestUpdate();
    this.updateComplete.then(() => this.renderRoot.querySelector("input")?.focus());
  }

  close() {
    this.hidden = true;
    clearTimeout(this.waiting);
    this.requestUpdate();
  }

  // What matches: the apps and pages whose name holds the words, then the notes that hold them.
  get found() {
    const words = this.query.trim().toLocaleLowerCase();
    const named = [...OWN.map((page) => ({ ...page, title: t(page.title) })), ...this.apps];
    const apps = words ? named.filter((app) => `${app.title} ${app.name}`.toLocaleLowerCase().includes(words)).slice(0, MOST_APPS) : [];
    return [...apps.map((app) => ({ kind: "app", app })), ...this.notes.slice(0, MOST_NOTES).map((note) => ({ kind: "note", note }))];
  }

  typed(event) {
    this.query = event.target.value;
    this.chosen = 0;
    clearTimeout(this.waiting);
    const words = this.query.trim();
    if (!words) { this.notes = []; return; }
    const asked = ++this.asked;  // an older answer that comes late is dropped
    this.waiting = setTimeout(async () => {
      const found = await this.api.call("search", { text: words }).catch(() => ({ notes: [] }));
      if (asked === this.asked) { this.notes = found.notes || []; this.chosen = Math.min(this.chosen, Math.max(0, this.found.length - 1)); }
    }, WAIT_MS);
  }

  keyed(event) {
    const count = this.found.length;
    if (event.key === "Escape") { event.preventDefault(); this.close(); }
    else if (event.key === "ArrowDown" && count) { event.preventDefault(); this.chosen = (this.chosen + 1) % count; }
    else if (event.key === "ArrowUp" && count) { event.preventDefault(); this.chosen = (this.chosen - 1 + count) % count; }
    else if (event.key === "Enter" && count) { event.preventDefault(); this.chose(this.found[this.chosen], event); }
  }

  // ↩ on a note: into the field that had the cursor, else open it. ⌘↩ (Ctrl↩) always opens, ⇧↩ copies the link.
  chose(item, event = {}) {
    if (item.kind === "note" && event.shiftKey) return this.copy(item.note.title);
    if (item.kind === "note" && this.target && !(event.metaKey || event.ctrlKey)) return this.insert(item.note.title);
    this.open(item);
  }

  insert(title) {
    const { element, start, end } = this.target;
    this.close();
    element.focus();
    element.setRangeText(linked(title), start, end, "end");
    element.dispatchEvent(new Event("input", { bubbles: true, composed: true }));  // the widget takes its value from it
  }

  async copy(title) {
    await navigator.clipboard.writeText(linked(title)).then(() => { this.said = t("Link copied"); }, () => { this.said = t("Could not copy"); });
  }

  open(item) {
    this.close();
    if (item.kind === "note") this.host.go(`${NOTES.name}/n/${item.note.id}`);
    else this.host.go(item.app.name === NOTES.name ? `${NOTES.name}/` : item.app.name);
  }

  updated(changed) {
    if (changed.has("chosen")) this.renderRoot.querySelector('li[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }

  row(item, index) {
    const on = { click: (event) => this.chose(item, event), move: () => { this.chosen = index; } };
    const selected = index === this.chosen ? "true" : "false";
    if (item.kind === "app") {
      return html`<li role="option" aria-selected=${selected} @click=${on.click} @pointermove=${on.move}>
        ${appIcon(item.app)}<b>${item.app.title}</b><small>${item.app.purpose || t("App")}</small></li>`;
    }
    return html`<li role="option" aria-selected=${selected} @click=${on.click} @pointermove=${on.move}>
      <span class="doc" aria-hidden="true">${icon("notes")}</span><b>${item.note.title}</b><small>${item.note.excerpt || ""}</small></li>`;
  }

  render() {
    if (this.hidden) return nothing;
    const found = this.found;
    const apps = found.filter((item) => item.kind === "app");
    const notes = found.filter((item) => item.kind === "note");
    const empty = this.query.trim() ? t("Nothing found.") : t("Search notes and apps");
    return html`<div class="box" role="dialog" aria-label=${t("Search")}>
      <input type="search" role="combobox" aria-expanded="true" aria-controls="found" placeholder=${t("Search notes and apps")} autocomplete="off" spellcheck="false"
        .value=${this.query} @input=${this.typed} @keydown=${this.keyed}>
      <ul id="found" role="listbox">${found.length ? html`
        ${apps.length ? html`<h3>${t("Apps")}</h3>${apps.map((item, i) => this.row(item, i))}` : nothing}
        ${notes.length ? html`<h3>${t("Knowledge base")}</h3>${notes.map((item, i) => this.row(item, apps.length + i))}` : nothing}`
        : html`<p>${empty}</p>`}</ul>${this.footer()}</div>`;
  }

  footer() {
    if (this.said) return html`<footer>${this.said}</footer>`;
    const into = this.target ? html`<span><kbd>↩</kbd> ${t("insert link")}</span><span><kbd>⌘↩</kbd> ${t("to open")}</span>` : html`<span><kbd>↩</kbd> ${t("to open")}</span>`;
    return html`<footer>${into}<span><kbd>⇧↩</kbd> ${t("copy link")}</span><span><kbd>esc</kbd> ${t("close")}</span></footer>`;
  }
}

if (!customElements.get("aios-spotlight")) customElements.define("aios-spotlight", AiosSpotlight);
