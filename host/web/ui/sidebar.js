// <ui-sidebar heading label>: the places of an app, as the sidebar of a Mac or an iPad. "heading" is the
// app's name above them; the slot "foot" takes what stands at its lower end, e.g. a button that shows the chat.
// On a narrow window (up to 720px wide) the same places are the tab bar of a phone: a row of icons with
// their names below, without heading and foot. Five places at most, as many as a tab bar holds.
//
// <ui-sidebar-item icon href current badge alert>: one place. Its name is its content; "icon" names one of
// <ui-icon> (icons.js). "href": it leads there, as a row does; without it, it is pressed (it fires "click").
// "current": it is the place that is open. "badge": a number beside it, red with "alert" (on a phone always red,
// on the icon).
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { glyph, iconStyles } from "./icons.js";
import { control } from "./tokens.js";

export class UiSidebar extends LitElement {
  static properties = { heading: {}, label: {} };
  static styles = [control, css`
    :host { display: block; height: 100%; min-height: 0; }
    nav { display: flex; flex-direction: column; gap: 2px; height: 100%; padding: 18px 10px 12px; overflow: auto;
      background: var(--ui-material); backdrop-filter: var(--ui-blur); -webkit-backdrop-filter: var(--ui-blur); box-shadow: inset -0.5px 0 0 var(--ui-line); }
    .brand { font-weight: 700; font-size: calc(var(--ui-size) * 1.6); letter-spacing: -0.01em; padding: 0 10px 10px; }
    .spacer { flex: 1; }
    ::slotted([slot="foot"]) { margin: 0 4px; }
    nav, .brand { user-select: none; -webkit-user-select: none; }
    @media (max-width: 720px) {
      nav { flex-direction: row; justify-content: space-around; gap: 0; height: auto; padding: 6px 4px calc(6px + env(safe-area-inset-bottom)); overflow: visible;
        box-shadow: inset 0 0.5px 0 var(--ui-line); }
      .brand, .spacer, slot[name="foot"] { display: none; }
    }`];

  render() {
    return html`<nav aria-label=${this.label || this.heading || nothing}>${this.heading ? html`<div class="brand">${this.heading}</div>` : nothing}
      <slot></slot><div class="spacer"></div><slot name="foot"></slot></nav>`;
  }
}

export class UiSidebarItem extends LitElement {
  static properties = { icon: {}, href: {}, current: { type: Boolean, reflect: true }, badge: {}, alert: { type: Boolean, reflect: true } };
  static styles = [control, iconStyles, css`
    :host { display: block; }
    .in { display: flex; align-items: center; gap: 10px; width: 100%; min-height: calc(var(--ui-row) - 8px); padding: 0 10px; border: 0; border-radius: var(--ui-box);
      background: transparent; font: inherit; color: inherit; text-align: left; text-decoration: none; cursor: pointer; position: relative;
      user-select: none; -webkit-user-select: none; -webkit-user-drag: none; -webkit-touch-callout: none; }
    .in svg { color: var(--ui-accent); }
    .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    :host([current]) .in { background: var(--ui-fill); color: var(--ui-on-accent); }
    :host([current]) .in svg { color: inherit; }
    .badge { font-size: var(--ui-small); line-height: 1.5; min-width: 20px; padding: 0 7px; border-radius: 999px; text-align: center;
      background: var(--ui-control); color: var(--ui-ink); font-variant-numeric: tabular-nums; }
    :host([alert]) .badge { background: var(--ui-bad); color: #fff; }
    :host([current]:not([alert])) .badge { background: color-mix(in srgb, var(--ui-on-accent) 24%, transparent); color: inherit; }
    @media (hover: hover) { :host(:not([current])) .in:hover { background: var(--ui-control); } }
    :focus-visible { outline-offset: -3px; }
    /* On a phone: a place of the tab bar, the icon above its name, what is open in the accent. */
    @media (max-width: 720px) {
      :host { flex: 1; min-width: 0; }
      .in { flex-direction: column; justify-content: center; gap: 2px; min-height: 0; padding: 4px 2px; font-size: 10px; font-weight: 500; color: var(--ui-muted); --ui-icon: 26px; }
      .in svg { color: inherit; }
      .name { flex: none; max-width: 100%; text-align: center; }
      :host([current]) .in, :host([current]) .in:hover { background: transparent; color: var(--ui-accent); }
      .badge, :host([current]) .badge { position: absolute; top: 0; left: 55%; min-width: 18px; padding: 0 5px; font-size: 11px; background: var(--ui-bad); color: #fff; }
      @media (hover: hover) { :host(:not([current])) .in:hover { background: transparent; color: var(--ui-ink); } }
    }`];

  // It leads somewhere as a row does: an address of the app, opened in a new tab with the key for one.
  follow(event) {
    if (event.metaKey || event.ctrlKey) window.open(this.href, "_blank", "noopener");
    else location.assign(this.href);
  }

  keyed(event) {
    if (event.key === "Enter") this.follow(event);
  }

  render() {
    const inside = html`${this.icon ? glyph(this.icon) : nothing}<span class="name"><slot></slot></span>${this.badge ? html`<span class="badge">${this.badge}</span>` : nothing}`;
    if (this.href) return html`<a class="in" role="link" tabindex="0" draggable="false" aria-current=${this.current ? "page" : nothing}
      @click=${this.follow} @keydown=${this.keyed}>${inside}</a>`;
    return html`<button class="in" type="button" aria-current=${this.current ? "page" : nothing}>${inside}</button>`;
  }
}

for (const [name, widget] of [["ui-sidebar", UiSidebar], ["ui-sidebar-item", UiSidebarItem]]) if (!customElements.get(name)) customElements.define(name, widget);
