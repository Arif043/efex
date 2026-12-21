// <ui-page heading detail back back-label>: one page of an app, under a large title as on an iPhone or a Mac.
// "detail" is a small line under the title (a count, a day); the slot "detail" takes one that holds more than
// words (tags, a date and a state). "back" is the address of the page one step up and "back-label" its name: a
// link with an arrow above the title leads there. The slot "tools" takes the buttons beside the title; the slot
// "search" a search field, beside the tools at a desk and a line of its own under the title on a narrow window (up
// to 720px wide). What the page holds is its content. The page does not scroll itself: the place it stands in
// does. The space under the head: --ui-page-space (18px). Fires "back" (cancelable) before it follows the way back.
// The way back is the part "back", e.g. for a page in a ui-list-detail that shows it only where it is narrow.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { glyph, iconStyles } from "./icons.js";
import { control, followed } from "./tokens.js";

export class UiPage extends LitElement {
  static properties = { heading: {}, detail: {}, back: {}, backLabel: { attribute: "back-label" }, searching: { state: true } };
  static styles = [control, iconStyles, css`
    :host { display: block; }
    header { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 8px 16px; margin-bottom: var(--ui-page-space, 18px); }
    .title { flex: 1 1 auto; min-width: 0; display: grid; gap: 2px; }
    h1 { margin: 0; font: 700 calc(var(--ui-size) * 2)/1.15 var(--ui-font); letter-spacing: -0.02em; overflow-wrap: anywhere; text-wrap: balance; }
    small { font-size: var(--ui-small); color: var(--ui-muted); }
    ::slotted([slot="detail"]) { margin-top: 4px; }
    .back { justify-self: start; display: inline-flex; align-items: center; gap: 2px; margin: 0 0 6px -6px; padding: 2px 6px 2px 0; border-radius: 6px;
      color: var(--ui-accent); text-decoration: none; cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-user-drag: none; }
    .tools { display: flex; align-items: center; gap: 8px; flex-shrink: 0; max-width: 100%; }
    ::slotted([slot="tools"]) { max-width: 100%; }  /* a group of buttons wraps rather than leave the window */
    ::slotted([slot="search"]) { width: 280px; display: flex; }
    [hidden] { display: none !important; }
    @media (hover: hover) { .back:hover { opacity: 0.75; } }
    /* On a phone: the search field is a line of its own under the title, as wide as the page. */
    @media (max-width: 720px) {
      header { align-items: flex-start; }
      .tools { order: 2; }
      .search { order: 3; flex: 1 1 100%; display: flex; }
      ::slotted([slot="search"]) { width: auto; flex: 1; }
    }`];

  // It leads somewhere as a row does: an address of the app, opened in a new tab with the key for one. Before, it
  // fires "back": whoever holds the page may go back by itself and keep the address from being followed. A page
  // that routes itself takes the address as the way back (followed).
  follow(event) {
    const asked = new Event("back", { bubbles: true, composed: true, cancelable: true });
    if (!(event.metaKey || event.ctrlKey) && !this.dispatchEvent(asked)) return;
    followed(this.back, event, true);
  }

  // Whether a search field is given: without one its place takes no room, also not a line on a phone.
  searched(event) {
    this.searching = event.target.assignedElements().length > 0;
  }

  render() {
    const back = this.back ? html`<a class="back" part="back" role="link" tabindex="0" draggable="false" @click=${this.follow}
      @keydown=${(event) => { if (event.key === "Enter") this.follow(event); }}>${glyph("back")}${this.backLabel || ""}</a>` : nothing;
    return html`<header><div class="title">${back}<h1>${this.heading}</h1>${this.detail ? html`<small>${this.detail}</small>` : nothing}<slot name="detail"></slot></div>
      <div class="search" ?hidden=${!this.searching}><slot name="search" @slotchange=${this.searched}></slot></div><div class="tools"><slot name="tools"></slot></div></header><slot></slot>`;
  }
}

if (!customElements.get("ui-page")) customElements.define("ui-page", UiPage);
