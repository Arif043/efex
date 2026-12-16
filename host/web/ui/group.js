// <ui-group heading foot>: rows that belong together, in one box, as in the settings of a Mac or a phone. The
// slot "tools" takes what can be done with the whole group, beside its heading.
// <ui-row label detail>: one row: what it is about at the left (slot "lead": an icon before it), its control
// at the right (slot "what": its words where they are more than words). "wide": the content takes the whole width. "href": the row leads somewhere. "press": the
// row is pressed like a button (it fires "click"). "current": it is the one that is open. "drag": it can be
// dragged (it fires "dragstart"). "bare": a row that leads somewhere shows no arrow, as a tab in a list of tabs.
// <ui-fold label detail meta open>: a row that opens to show what belongs to it, a step further in. The slot
// "actions" takes what can be done with it; with a pointer they show where the pointer is. Fires "toggle".
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

const arrow = html`<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;
const rowStyles = css`
  .in { display: flex; align-items: center; gap: 12px; min-height: var(--ui-row); padding: 6px var(--ui-pad) 6px calc(var(--ui-pad) + var(--ui-indent, 0px)); width: 100%; font: inherit; color: inherit;
    text-decoration: none; text-align: left; border: 0; background: transparent; }
  a.in, button.in { cursor: pointer; }
  .what { flex: 1 1 90px; min-width: 0; display: grid; gap: 1px; }
  small { font-size: var(--ui-small); color: var(--ui-muted); overflow-wrap: anywhere; }
  .arrow { width: 14px; height: 14px; flex-shrink: 0; fill: none; stroke: var(--ui-muted); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  @media (hover: hover) { a.in:hover, button.in:hover { background: var(--ui-control); } }
  /* On a phone the words keep most of the row; what can be done moves below them when it does not fit. */
  @media (pointer: coarse) { .what { flex-basis: 58%; } }
  :focus-visible { outline-offset: -3px; }`;
// The words of a row. The slot "what" takes them where they are more than words, e.g. a name with a tag.
const what = (label, detail) => html`<div class="what"><slot name="what"><span>${label}</span></slot>${detail ? html`<small>${detail}</small>` : nothing}</div>`;

export class UiGroup extends LitElement {
  static properties = { heading: {}, foot: {} };
  static styles = [control, css`
    :host { display: block; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    header:has(h2) { margin-bottom: 6px; }
    ::slotted([slot="tools"]) { margin-bottom: 4px; }
    h2 { margin: 0; padding: 0 var(--ui-pad); font: 600 var(--ui-size)/1.3 var(--ui-font); color: var(--ui-ink); }
    .box { border-radius: var(--ui-box); background: var(--ui-group); box-shadow: 0 0 0 0.5px var(--ui-line); overflow: hidden; }
    p { margin: 6px 0 0; padding: 0 var(--ui-pad); font-size: var(--ui-small); color: var(--ui-muted); }
    /* On a touch screen a heading is the small capital line over a list. */
    @media (pointer: coarse) { h2 { font-weight: 400; font-size: var(--ui-small); text-transform: uppercase; letter-spacing: 0.03em; color: var(--ui-muted); } }`];

  render() {
    return html`<header>${this.heading ? html`<h2>${this.heading}</h2>` : nothing}<slot name="tools"></slot></header><div class="box" role="group" aria-label=${this.heading || nothing}><slot></slot></div>
      ${this.foot ? html`<p>${this.foot}</p>` : html`<slot name="foot"></slot>`}`;
  }
}

export class UiRow extends LitElement {
  static properties = { label: {}, detail: {}, href: {}, wide: { type: Boolean, reflect: true }, press: { type: Boolean, reflect: true },
    current: { type: Boolean, reflect: true }, drag: { type: Boolean }, bare: { type: Boolean } };
  static styles = [control, rowStyles, css`
    :host { display: block; }
    :host(:not(:first-child)) { box-shadow: inset 0 0.5px 0 var(--ui-line); }
    .control { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; min-width: 0; flex: 0 1 auto; margin-left: auto; }
    :host([current]) .in, :host([current]) .in:hover { background: var(--ui-fill); color: var(--ui-on-accent); }
    :host([current]) small, :host([current]) .arrow { color: inherit; stroke: currentColor; }
    :host([current]) .what span { font-weight: 600; }
    :host([wide]) .in { display: grid; gap: 10px; align-items: stretch; }
    :host([wide]) .control { display: block; margin-left: 0; }
    :host([wide]) ::slotted(:is(ui-input, ui-select)) { display: flex; }`];

  // A row that leads somewhere is a link of the app, not of the browser: it carries no address the browser would
  // show while the pointer is over it. With the key for a new tab it opens there, as a link does.
  follow(event) {
    if (event.metaKey || event.ctrlKey) window.open(this.href, "_blank", "noopener");
    else location.assign(this.href);
  }

  keyed(event) {
    if (event.key === "Enter") this.follow(event);
  }

  render() {
    const inside = html`<slot name="lead"></slot>${what(this.label, this.detail)}<div class="control"><slot></slot></div>`;
    if (this.href) return html`<a class="in" role="link" tabindex="0" draggable=${this.drag ? "true" : "false"} aria-current=${this.current ? "true" : nothing}
      @click=${this.follow} @keydown=${this.keyed}>${inside}${this.drag || this.bare ? nothing : arrow}</a>`;
    return this.press ? html`<button class="in" type="button">${inside}</button>` : html`<div class="in">${inside}</div>`;
  }
}

export class UiFold extends LitElement {
  static properties = { label: {}, detail: {}, meta: {}, open: { type: Boolean, reflect: true }, acting: { state: true } };
  static styles = [control, rowStyles, css`
    :host { display: block; }
    :host(:not(:first-child)) { box-shadow: inset 0 0.5px 0 var(--ui-line); }
    :host([open]) .arrow { rotate: 90deg; }
    .more { box-shadow: inset 0 0.5px 0 var(--ui-line); --ui-indent: calc(var(--ui-indent-above, 0px) + 18px); }
    :host { --ui-indent-above: var(--ui-indent, 0px); }
    .head { position: relative; display: flex; align-items: center; }
    .meta { font-size: var(--ui-small); color: var(--ui-muted); font-variant-numeric: tabular-nums; }
    .acts { display: flex; align-items: center; padding-right: 6px; }
    @media (hover: hover) {
      .acts { position: absolute; right: 26px; top: 0; bottom: 0; opacity: 0; background: var(--ui-group); }
      .head:hover .acts, .head:focus-within .acts { opacity: 1; }
      /* over the row that is pointed at, the colour of that row: the translucent control over the group */
      .head:hover .acts { background: linear-gradient(var(--ui-control), var(--ui-control)), var(--ui-group); }
    }
    .acts.none { display: none; }  /* no actions: nothing lies over the row */
    @media (prefers-reduced-motion: no-preference) { .arrow { transition: rotate 180ms cubic-bezier(0.2, 0.9, 0.3, 1); } }`];

  flip() {
    this.open = !this.open;
    told(this, "toggle");
  }

  render() {
    return html`<div class="head"><button class="in" type="button" aria-expanded=${this.open ? "true" : "false"} @click=${this.flip}>
      <slot name="lead"></slot>${what(this.label, this.detail)}${this.meta ? html`<span class="meta">${this.meta}</span>` : nothing}${arrow}</button>
      <div class=${this.acting ? "acts" : "acts none"}><slot name="actions" @slotchange=${(event) => { this.acting = event.target.assignedElements().length > 0; }}></slot></div></div>${this.open ? html`<div class="more"><slot></slot></div>` : nothing}`;
  }
}

for (const [name, widget] of [["ui-group", UiGroup], ["ui-row", UiRow], ["ui-fold", UiFold]]) if (!customElements.get(name)) customElements.define(name, widget);
