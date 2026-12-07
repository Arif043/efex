// <ui-tiles label>: an overview as tiles, as the widgets of the Home screen or the categories of the Health app:
// each part of something says in a few lines what is in it, and a press opens it. The tiles fill the width in
// columns of at least 210px; where the element is narrow (under 520px) they stand two by two.
//
// <ui-tile icon heading href badge alert empty>: one tile. "icon" names one of <ui-icon> (icons.js), drawn on a
// ground of the accent; "heading" is its name; "badge" a number beside it, red with "alert". What the element holds
// are its lines, one element each, at most two lines of text apiece; the first stands in the colour of the words,
// the others quieter. Without lines it says "empty". "href": it leads there, as a row does; without it, it is
// pressed (it fires "click").
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { glyph, iconStyles } from "./icons.js";
import { control } from "./tokens.js";

export class UiTiles extends LitElement {
  static properties = { label: {} };
  static styles = css`
    :host { display: block; container: ui-tiles / inline-size; }
    .all { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 14px; }
    @container ui-tiles (max-width: 519px) { .all { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; } }`;

  render() {
    return html`<div class="all" role="list" aria-label=${this.label || nothing}><slot></slot></div>`;
  }
}

export class UiTile extends LitElement {
  static properties = { icon: {}, heading: {}, href: {}, badge: {}, alert: { type: Boolean, reflect: true }, empty: {}, filled: { state: true } };
  static styles = [control, iconStyles, css`
    :host { display: block; min-width: 0; }
    .in { display: grid; grid-template-rows: auto 1fr; gap: 12px; width: 100%; height: 100%; min-height: 132px; padding: 14px 16px 16px; border: 0;
      border-radius: var(--ui-box); background: var(--ui-group); box-shadow: 0 0 0 0.5px var(--ui-line); font: inherit; color: var(--ui-ink); text-align: left;
      text-decoration: none; cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-user-drag: none; -webkit-touch-callout: none; }
    .head { display: flex; align-items: center; gap: 10px; }
    .mark { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 8px; flex-shrink: 0; --ui-icon: 18px;
      background: color-mix(in srgb, var(--ui-accent) 14%, transparent); color: var(--ui-accent); }
    b { flex: 1; min-width: 0; font-weight: 600; overflow-wrap: anywhere; }
    .badge { font-size: var(--ui-small); line-height: 1.5; min-width: 20px; padding: 0 7px; border-radius: 999px; text-align: center; font-weight: 500;
      background: var(--ui-control); color: var(--ui-ink); font-variant-numeric: tabular-nums; }
    :host([alert]) .badge { background: var(--ui-bad); color: #fff; }
    .lines { display: grid; gap: 4px; align-content: start; font-size: var(--ui-small); color: var(--ui-muted); }
    ::slotted(*) { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; margin: 0; }
    ::slotted(:first-child) { color: var(--ui-ink); }
    .none { color: var(--ui-muted); }
    :focus-visible { outline-offset: 2px; }
    @media (hover: hover) { .in:hover { background: var(--ui-control); } }
    @media (prefers-reduced-motion: no-preference) {
      .in { transition: background-color 140ms, transform 140ms; }
      .in:active { transform: scale(0.98); }
    }
    /* Two narrow columns: the name gets a line of its own under its mark and its number. */
    @container ui-tiles (max-width: 519px) {
      .in { min-height: 120px; padding: 12px; }
      .head { flex-wrap: wrap; row-gap: 8px; }
      b { order: 3; flex-basis: 100%; hyphens: auto; overflow-wrap: break-word; }
      .badge { margin-left: auto; }
    }`];

  constructor() {
    super();
    this.filled = false;
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("role", "listitem");
  }

  // It leads somewhere as a row does: an address of the app, opened in a new tab with the key for one.
  follow(event) {
    if (event.metaKey || event.ctrlKey) window.open(this.href, "_blank", "noopener");
    else location.assign(this.href);
  }

  keyed(event) {
    if (event.key === "Enter") this.follow(event);
  }

  counted(event) {
    this.filled = event.target.assignedElements().length > 0;
  }

  render() {
    const inside = html`<span class="head">${this.icon ? html`<span class="mark">${glyph(this.icon)}</span>` : nothing}<b>${this.heading}</b>
      ${this.badge ? html`<span class="badge">${this.badge}</span>` : nothing}</span>
      <span class="lines"><slot @slotchange=${this.counted}></slot>${this.filled ? nothing : html`<span class="none">${this.empty || ""}</span>`}</span>`;
    if (this.href) return html`<a class="in" role="link" tabindex="0" draggable="false" @click=${this.follow} @keydown=${this.keyed}>${inside}</a>`;
    return html`<button class="in" type="button">${inside}</button>`;
  }
}

if (!customElements.get("ui-tiles")) customElements.define("ui-tiles", UiTiles);
if (!customElements.get("ui-tile")) customElements.define("ui-tile", UiTile);
