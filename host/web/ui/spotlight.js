// <ui-spotlight>: one field that finds, on every page of the host, what the host's composer says (GET /spotlight):
// in efex the notes of the context by their words, the apps and pages by their name, and within the apps what they
// hold, the chats and the files. What is within has to be asked of every app and comes after the rest. ⌘K (Ctrl+K), or "/"
// where nothing is being typed, opens it, and so does search() for a button of a page: a phone has no keys. ↑ ↓ choose, ↩ opens, Esc closes. Opened while a text field has the cursor,
// ↩ on a note writes the link [[Title]] into that field where the cursor was (⌘↩ opens the note instead); ⇧↩ copies
// the link. The link is then marked like every other (links.js).
//
// The last line hands the words to the agent, where the composer has one: it finds an item of the kind "ask", which says
// where its chat stands. The words go there beside the address (taken()), never in it: a link from elsewhere could
// otherwise make the agent do something.
//
// install() puts it into the page once; kit/session.js does that for every page that is signed in, so no app
// needs to do anything for it.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { copied } from "./copying.js";
import { linked, linkStyles, marked } from "./links.js";
import { language, t } from "./texts.js";
import { control, followed, tokens } from "./tokens.js";

const WAIT_MS = 180;     // typing rests this long before the host is asked
const TYPED = ["text", "search", "url", ""];
// The kinds in the order they are shown, each with its heading and, for one without a picture, its drawing.
const KINDS = [["app", "Apps"], ["entry", "In the apps"], ["note", "Notes", "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"],
  ["chat", "Chats", "M4 5h16v11H9l-5 4z"], ["file", "Files", "M7 3h7l5 5v13H7zM14 3v5h5"], ["ask", "Assistant", "M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"]];
const ASKED = "ui-spotlight.ask";  // where the words for the agent wait till its page takes them

// What was found, in the order it is shown. One of a kind this page does not know is an app's.
export function ordered(items) {
  const kinds = KINDS.map(([kind]) => kind);
  const place = (item) => kinds.indexOf(item.kind);
  return items.map((item, i) => [kinds.includes(item.kind) ? item : { ...item, kind: kinds[0] }, i]).sort(([a, i], [b, j]) => place(a) - place(b) || i - j).map(([item]) => item);
}

// Whether the key opens the spotlight: ⌘K / Ctrl+K always, "/" only where nothing is being typed.
export function opens(event) {
  if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") return true;
  if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return false;
  return !event.composedPath().some((el) => el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

// The words that wait for the agent, given once: for the page with its chat, when it is there and at every "ui-ask".
export function taken() {
  const words = sessionStorage.getItem(ASKED) || "";
  sessionStorage.removeItem(ASKED);
  return words;
}

// The field that has the cursor, through the shadow roots of the apps: one a link can be written into, or null.
function field() {
  let at = document.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  const writable = at && !at.disabled && !at.readOnly && (at.tagName === "TEXTAREA" || (at.tagName === "INPUT" && TYPED.includes(at.getAttribute("type") || "")));
  return writable ? { element: at, start: at.selectionStart ?? at.value.length, end: at.selectionEnd ?? at.value.length } : null;
}

// Goes where an item opens: a page that routes itself (the workspace) stays as it is, else the address is loaded
// (followed); on the same page only a part after # changes.
const go = (open) => followed(open);

export class UiSpotlight extends LitElement {
  static styles = [tokens, control, linkStyles, css`
    :host { position: fixed; inset: 0; z-index: 2147483000; display: grid; justify-items: center; align-items: start;
      padding-top: min(18vh, 160px); background: rgb(0 0 0 / 0.22); text-shadow: none; }
    :host([hidden]) { display: none; }
    .box { width: min(640px, calc(100vw - 24px)); max-height: min(70vh, 560px); display: grid; grid-template-rows: auto 1fr auto; overflow: hidden;
      border-radius: 16px; border: 0.5px solid var(--ui-line); color: var(--ui-ink);
      background: color-mix(in srgb, var(--ui-group) 90%, transparent); backdrop-filter: blur(30px) saturate(1.8); -webkit-backdrop-filter: blur(30px) saturate(1.8);
      box-shadow: 0 24px 70px rgb(0 0 0 / 0.32), 0 1px 3px rgb(0 0 0 / 0.14); }
    input { font: inherit; font-size: 20px; color: inherit; background: none; border: 0; outline: none; padding: 16px 18px; width: 100%;
      border-bottom: 0.5px solid var(--ui-line); }
    ul { list-style: none; margin: 0; padding: 6px; overflow: auto; }
    h3 { margin: 8px 10px 4px; font-size: 11px; font-weight: 600; color: var(--ui-muted); text-transform: uppercase; letter-spacing: 0.04em; }
    li { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; align-items: center; padding: 8px 10px; border-radius: 10px; cursor: pointer; }
    li[aria-selected="true"] { background: var(--ui-fill); color: var(--ui-on-accent); }
    li[aria-selected="true"] small { color: inherit; opacity: 0.85; }
    li[aria-selected="true"] mark.ui-link { --ground: rgb(255 255 255 / 0.22); color: inherit; }
    .mark { grid-row: span 2; width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center; overflow: hidden;
      background: color-mix(in srgb, var(--ui-accent) 20%, transparent); color: var(--ui-accent); font-weight: 600; }
    li[aria-selected="true"] .mark { background: rgb(255 255 255 / 0.22); color: inherit; }
    .mark img { width: 100%; height: 100%; object-fit: cover; }
    .mark svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
    b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    small { color: var(--ui-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--ui-small); }
    p { margin: 14px 16px; color: var(--ui-muted); }
    @media (hover: none) { footer.keys { display: none; } }  /* nothing to press there */
    footer { display: flex; flex-wrap: wrap; gap: 4px 16px; padding: 8px 16px; border-top: 0.5px solid var(--ui-line); font-size: var(--ui-small); color: var(--ui-muted); }
    kbd { font: inherit; font-weight: 600; }
    @media (prefers-reduced-motion: no-preference) {
      .box { animation: in 140ms cubic-bezier(0.16, 1, 0.3, 1); }
      @keyframes in { from { opacity: 0; transform: scale(0.97) translateY(-6px); } }
    }`];

  static properties = { query: { state: true }, items: { state: true }, chosen: { state: true }, said: { state: true } };

  constructor() {
    super();
    Object.assign(this, { query: "", items: [], chosen: 0, said: "", asked: 0, parts: null, server: (url) => fetch(url) });
    this.addEventListener("click", (event) => { if (event.target === this) this.close(); });
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.shown) this.hidden = true;  // closed until a key opens it (not in the constructor: no attribute may be set there)
  }

  show() {
    this.shown = true;
    this.target = field();  // taken before the search field takes the cursor
    Object.assign(this, { hidden: false, query: "", items: [], chosen: 0, said: "" });
    this.requestUpdate();
    this.performUpdate();  // at once: a phone brings its keyboard only for a field focused within the tap
    this.renderRoot.querySelector("input")?.focus();
  }

  close() {
    this.hidden = true;
    clearTimeout(this.waiting);
    this.requestUpdate();
  }

  typed(event) {
    this.query = event.target.value;
    this.chosen = 0;
    clearTimeout(this.waiting);
    const words = this.query.trim();
    const asked = ++this.asked;  // an older answer that comes late is dropped
    if (!words) { this.items = []; return; }
    this.waiting = setTimeout(() => {
      this.parts = [null, null];
      ["", "1"].forEach((within, i) => this.look({ text: words, language, ...(within && { within }) }).then((found) => {
        if (asked !== this.asked) return;
        this.parts[i] = found;
        this.found(ordered(this.parts.flatMap((part) => part || [])));
      }));
    }, WAIT_MS);
  }

  async look(query) {
    const answer = await this.server(`/spotlight?${new URLSearchParams(query)}`).catch(() => null);
    return answer?.ok ? (await answer.json()).items || [] : [];
  }

  // What comes later may stand before the line that was chosen: that line stays the chosen one.
  found(items) {
    const kept = this.chosen ? this.items[this.chosen] : null;
    this.items = items;
    this.chosen = Math.max(0, kept ? items.findIndex((item) => item.open === kept.open) : 0);
  }

  keyed(event) {
    const count = this.items.length;
    if (event.key === "Escape") { event.preventDefault(); this.close(); }
    else if (event.key === "ArrowDown" && count) { event.preventDefault(); this.chosen = (this.chosen + 1) % count; }
    else if (event.key === "ArrowUp" && count) { event.preventDefault(); this.chosen = (this.chosen - 1 + count) % count; }
    else if (event.key === "Enter" && count) { event.preventDefault(); if (!this.hasty) this.chose(this.items[this.chosen], event); }
  }

  // Whether the agent's line is chosen only because the others are still being looked for.
  get hasty() {
    return this.items[0]?.kind === "ask" && this.parts?.includes(null);
  }

  // ↩ on a note: into the field that had the cursor, else open it. ⌘↩ (Ctrl↩) always opens, ⇧↩ copies the link.
  chose(item, event = {}) {
    if (item.kind === "note" && event.shiftKey) return this.copy(item.title);
    if (item.kind === "note" && this.target && !(event.metaKey || event.ctrlKey)) return this.insert(item.title);
    this.close();
    if (item.kind === "ask") return this.hand(item);
    go(item.open);
  }

  // To the page with the agent's chat: this one, if it says so, else the one at the item's address.
  hand(item) {
    sessionStorage.setItem(ASKED, this.query.trim());
    if (window.dispatchEvent(new CustomEvent("ui-ask", { cancelable: true }))) go(item.open);
  }

  insert(title) {
    const { element, start, end } = this.target;
    this.close();
    element.focus();
    element.setRangeText(linked(title), start, end, "end");
    element.dispatchEvent(new Event("input", { bubbles: true, composed: true }));  // the page takes the value from it
  }

  async copy(title) {
    this.said = await copied(linked(title)) ? t("Link copied") : t("Could not copy");
  }

  updated(changed) {
    if (changed.has("chosen")) this.renderRoot.querySelector('li[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }

  row(item, index) {
    const drawing = KINDS.find(([kind]) => kind === item.kind)?.[2];
    const mark = drawing ? html`<svg viewBox="0 0 24 24"><path d=${drawing}></path></svg>`
      : item.picture ? html`<img src=${item.picture} alt="">` : (item.title || "?").slice(0, 1).toUpperCase();
    return html`<li role="option" aria-selected=${index === this.chosen ? "true" : "false"} @click=${(event) => this.chose(item, event)}
      @pointermove=${() => { this.chosen = index; }}><span class="mark" aria-hidden="true">${mark}</span><b>${item.kind === "ask" ? t("Ask the assistant") : item.title}</b><small>${item.kind === "ask" ? this.query : marked(item.detail || "")}</small></li>`;
  }

  footer() {
    if (this.said) return html`<footer>${this.said}</footer>`;
    const into = this.target ? html`<span><kbd>↩</kbd> ${t("insert link")}</span><span><kbd>⌘↩</kbd> ${t("open")}</span>` : html`<span><kbd>↩</kbd> ${t("open")}</span>`;
    return html`<footer class="keys">${into}<span><kbd>⇧↩</kbd> ${t("copy link")}</span><span><kbd>esc</kbd> ${t("close")}</span></footer>`;
  }

  render() {
    if (this.hidden) return nothing;
    const groups = KINDS.map(([kind, heading]) => [heading, this.items.map((item, i) => [item, i]).filter(([item]) => item.kind === kind)]).filter(([, rows]) => rows.length);
    const waiting = this.parts?.includes(null);
    return html`<div class="box" role="dialog" aria-label=${t("Search")}>
      <input type="search" role="combobox" aria-expanded="true" aria-controls="found" placeholder=${t("Search everything")} autocomplete="off" spellcheck="false"
        .value=${this.query} @input=${this.typed} @keydown=${this.keyed}>
      <ul id="found" role="listbox">${groups.length ? groups.map(([heading, rows]) => html`<h3>${t(heading)}</h3>${rows.map(([item, i]) => this.row(item, i))}`)
        : html`<p>${!this.query.trim() ? t("Search everything") : waiting ? t("Searching …") : t("Nothing found.")}</p>`}</ul>${this.footer()}</div>`;
  }
}

if (!customElements.get("ui-spotlight")) customElements.define("ui-spotlight", UiSpotlight);

// Puts the spotlight into the page, once, with the keys that open it from everywhere on it.
// server: what asks the host, for a page that has another one than the browser's, like a demo.
export function install(server) {
  if (document.querySelector("ui-spotlight")) return;
  const spot = document.body.appendChild(document.createElement("ui-spotlight"));
  if (server) spot.server = server;
  window.addEventListener("keydown", (event) => {
    if (!opens(event)) return;
    event.preventDefault();
    spot.show();
  }, true);
}

// Opens it, from a button of a page. Called within the tap, so that a phone brings its keyboard.
export const search = () => document.querySelector("ui-spotlight")?.show();
