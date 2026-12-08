// <ui-menu .items=${[[value, text, kind]]} label icon kind>: a button that opens a menu of commands, as the
// pull-down menu of a Mac or the menu behind "…" on an iPhone. What the button shows is the content of the element;
// "icon": an icon alone, round, named by "label"; "kind" is the kind of the button (ui-button). An item of kind "bad"
// removes something and stands in red. Choosing one sets "value" and fires "select"; the menu closes and the keyboard
// is back on the button.
//
// The menu is a popover: it lies above everything, and a click beside it or Escape closes it. Anchor positioning
// places it under its button and turns it where it would leave the window; without anchor positioning a script
// places it. The arrow keys, Home and End move in it: focusgroup, or a script where the browser has none. Opened by
// the keyboard (Enter, Space, the down arrow) the keyboard goes into the menu; opened by a click it stays on the
// button until the down arrow is pressed.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import "./button.js";
import { control, told } from "./tokens.js";

// The look of a menu, for every menu of the system (this one, the actions of a row): a popover of commands, each an
// item; one of kind "bad" stands in red.
export const menuLook = css`
  [popover] { border: 0; padding: 0; color: var(--ui-ink); font: inherit; min-width: 220px; max-width: min(320px, calc(100vw - 16px)); overflow: hidden;
    background: color-mix(in srgb, var(--ui-group) 92%, transparent); backdrop-filter: var(--ui-blur); -webkit-backdrop-filter: var(--ui-blur); border-radius: 12px;
    box-shadow: 0 0 0 0.5px var(--ui-line), var(--ui-float); }  /* more solid than a sidebar: its words lie over other words */
  .item { display: flex; align-items: center; width: 100%; min-height: calc(var(--ui-row) - 6px); padding: 0 var(--ui-pad); border: 0; background: transparent;
    font: inherit; color: inherit; text-align: left; cursor: pointer; user-select: none; -webkit-user-select: none; }
  .item + .item { box-shadow: inset 0 0.5px 0 var(--ui-line); }
  .item.bad { color: var(--ui-bad); }
  .item:focus { outline: none; }
  @media (hover: hover) { .item:hover { background: var(--ui-control); } }
  .item:focus-visible { background: var(--ui-fill); color: var(--ui-on-accent); }
  @media (prefers-reduced-motion: no-preference) {
    [popover] { opacity: 0; translate: 0 -4px; transition: opacity, translate, display, overlay; transition-duration: 0.15s; transition-behavior: allow-discrete; }
    [popover]:popover-open { opacity: 1; translate: 0 0; transition-duration: 0.1s; @starting-style { opacity: 0; translate: 0 -4px; } }
  }`;

const ANCHORED = CSS.supports("position-area: block-end");
const GROUPED = "focusGroup" in HTMLElement.prototype;
const KEYS = ["ArrowDown", "ArrowUp", "Home", "End"];

export class UiMenu extends LitElement {
  static properties = { items: { attribute: false }, label: {}, icon: { type: Boolean }, kind: {}, value: {}, open: { state: true } };
  static styles = [control, menuLook, css`
    :host { display: inline-flex; }
    @supports (position-area: block-end) {
      [popover] { inset: auto; margin: 6px 0; position-area: block-end span-inline-end; position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline; }
    }
    @supports not (position-area: block-end) { [popover] { position: fixed; inset: auto; margin: 0; } }`];

  constructor() {
    super();
    Object.assign(this, { items: [], value: "", open: false });
    this.entering = false;
  }

  get list() {
    return this.renderRoot.querySelector("[popover]");
  }

  get trigger() {
    return this.renderRoot.querySelector("ui-button");
  }

  get choices() {
    return [...this.renderRoot.querySelectorAll(".item:not(:disabled)")];
  }

  // The keyboard back on the button, e.g. after a choice or Escape.
  back() {
    this.trigger.renderRoot.querySelector("button")?.focus();
  }

  // A click on the button opens or closes the menu. One made by the keyboard (it has no count of clicks) goes into it.
  pressed(event) {
    this.entering = event.detail === 0;
    this.list.togglePopover({ source: this.trigger });
  }

  // The down arrow on the button opens the menu and goes into it, also when a click opened it.
  down(event) {
    if (event.key !== "ArrowDown") return;
    event.preventDefault();
    if (this.open) this.choices[0]?.focus();
    else {
      this.entering = true;
      this.list.showPopover({ source: this.trigger });
    }
  }

  toggled(event) {
    this.open = event.newState === "open";
    if (this.open && !ANCHORED) this.place();
    if (this.open && this.entering) this.choices[0]?.focus();
    this.entering = false;
  }

  // Where the browser has no anchor positioning: under the button, or above it and turned where there is no room.
  place() {
    const at = this.trigger.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = this.list;
    const left = at.left + width > innerWidth - 8 ? Math.max(8, at.right - width) : at.left;
    const top = at.bottom + 6 + height > innerHeight - 8 ? Math.max(8, at.top - 6 - height) : at.bottom + 6;
    Object.assign(this.list.style, { left: `${left}px`, top: `${top}px` });
  }

  keyed(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      this.list.hidePopover();
      this.back();
      return;
    }
    if (GROUPED || !KEYS.includes(event.key)) return;
    const choices = this.choices;
    const now = choices.indexOf(this.renderRoot.activeElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? choices.length - 1 : (now + (event.key === "ArrowUp" ? -1 : 1) + choices.length) % choices.length;
    event.preventDefault();
    choices[next]?.focus();
  }

  // The pointer over an item puts the keyboard there too, so the two never point at different items.
  hovered(event) {
    const item = event.target.closest?.(".item");
    if (item && item !== this.renderRoot.activeElement) item.focus();
  }

  chose(event) {
    const item = event.target.closest?.(".item");
    if (!item) return;
    this.list.hidePopover();
    this.back();
    this.value = item.dataset.value;
    told(this, "select");
  }

  // The keyboard left the menu with Tab: it closes.
  left(event) {
    if (this.open && !this.list.contains(event.relatedTarget)) this.list.hidePopover();
  }

  render() {
    const role = (name) => (GROUPED ? nothing : name);  // focusgroup gives the roles by itself
    return html`<ui-button popup="menu" ?expanded=${this.open} ?icon=${this.icon} kind=${this.kind || nothing} label=${this.label || nothing}
      @click=${this.pressed} @keydown=${this.down}><slot></slot></ui-button><div popover="auto" @toggle=${this.toggled} @keydown=${this.keyed}
      @click=${this.chose} @pointermove=${this.hovered} @focusout=${this.left}><div focusgroup="menu nomemory" role=${role("menu")} aria-label=${this.label || nothing}>
      ${this.items.map(([value, text, kind]) => html`<button type="button" class="item ${kind || ""}" role=${role("menuitem")} data-value=${value}>${text}</button>`)}
      </div></div>`;
  }
}

if (!customElements.get("ui-menu")) customElements.define("ui-menu", UiMenu);
