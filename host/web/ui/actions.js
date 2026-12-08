// <ui-actions .items=${[[value, text, kind]]} label>: what can be done with one thing in a list (a row, a card),
// without opening it, as on an iPhone. The element holds the thing; it stays as it was. Its commands show:
// - as a menu where the pointer is, at a right click, or at a long press of a finger;
// - from the keyboard with the context menu key or Shift+F10, under the thing;
// - wiped to the left with a finger, as buttons at its right edge: all of them where there are three at most, else the
//   first and the last; a tap beside them or on the thing closes them.
// An item of kind "bad" removes something and stands in red. Choosing one sets "value" and fires "select". The
// press that opened the commands does not also open the thing. --ui-actions-radius rounds the buttons as the thing is.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { menuLook } from "./menu.js";
import { control, told } from "./tokens.js";

const LONG = 500;    // ms a finger rests before the menu comes
const MOVED = 8;     // px a finger may move and still be resting
const BUTTON = 96;   // px of one button behind the thing, room for a word as "Übernehmen"

export class UiActions extends LitElement {
  static properties = { items: { attribute: false }, label: {}, value: {}, shift: { state: true }, open: { state: true } };
  static styles = [control, menuLook, css`
    :host { display: block; position: relative; }
    :host([wiped]) { overflow: hidden; border-radius: var(--ui-actions-radius, 0); }
    .face { position: relative; z-index: 1; touch-action: pan-y; }
    :host(:not(:first-child)) .face { box-shadow: inset 0 0.5px 0 var(--ui-line); }  /* rows of a group, one under the other */
    :host([wiped]) .face { -webkit-user-select: none; user-select: none; }
    .swipe { position: absolute; inset: 0 0 0 auto; display: flex; justify-content: flex-end; overflow: hidden; }
    .swipe button { flex: 1 0 auto; min-width: 0; padding: 0 10px; border: 0; color: #fff; font: 500 var(--ui-small)/1.2 var(--ui-font); background: #8e8e93; }
    .swipe button.bad { background: var(--ui-bad); }
    .swipe button.accent { background: var(--ui-fill); }
    [popover] { position: fixed; inset: auto; margin: 0; }
    @media (prefers-reduced-motion: no-preference) { .face.settle { transition: translate 0.22s cubic-bezier(0.2, 0.9, 0.3, 1); } }`];

  constructor() {
    super();
    Object.assign(this, { items: [], label: "", value: "", shift: 0, open: false });
    this.swallow = false;
    // A press that opened or closed the commands is no click on the thing.
    this.addEventListener("click", (event) => {
      if (!this.swallow) return;
      this.swallow = false;
      event.preventDefault();
      event.stopPropagation();
    }, true);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this.resting);
  }

  get list() {
    return this.renderRoot.querySelector("[popover]");
  }

  get choices() {
    return [...this.renderRoot.querySelectorAll("[popover] .item")];
  }

  // What shows when the thing is wiped aside, the last at the right edge.
  get wiped() {
    return this.items.length <= 3 ? this.items : [this.items[0], this.items.at(-1)];
  }

  get width() {
    return this.wiped.length * BUTTON;
  }

  // The menu at a point of the window, kept inside it.
  show(x, y, keyboard) {
    if (!this.items.length) return;
    this.close();
    const list = this.list;
    list.showPopover();
    const { offsetWidth: width, offsetHeight: height } = list;
    Object.assign(list.style, { left: `${Math.max(8, Math.min(x, innerWidth - width - 8))}px`, top: `${y + height > innerHeight - 8 ? Math.max(8, y - height) : y}px` });
    if (keyboard) this.choices[0]?.focus();
  }

  asked(event) {
    if (!this.items.length) return;
    event.preventDefault();
    if (this.open) return;  // the long press opened it already
    if (!event.clientX && !event.clientY) {  // the context menu key: under the thing
      const box = this.getBoundingClientRect();
      this.returnTo = event.target;  // the keyboard goes back there when the menu closes
      this.show(box.left + 12, box.bottom + 4, true);
    } else this.show(event.clientX, event.clientY, false);
  }

  toggled(event) {
    this.open = event.newState === "open";
    if (!this.open && this.returnTo) {
      this.returnTo.focus?.();
      this.returnTo = null;
    }
  }

  keyed(event) {
    const choices = this.choices;
    const now = choices.indexOf(this.renderRoot.activeElement);
    const moves = { ArrowDown: now + 1, ArrowUp: now - 1, Home: 0, End: choices.length - 1 };
    if (event.key === "Escape") {
      event.preventDefault();
      this.list.hidePopover();
      return;
    }
    if (!(event.key in moves)) return;
    event.preventDefault();
    choices[(moves[event.key] + choices.length) % choices.length]?.focus();
  }

  chose(event) {
    const item = event.target.closest?.(".item, .swipe button");
    if (!item) return;
    if (this.open) this.list.hidePopover();
    this.close();
    this.value = item.dataset.value;
    told(this, "select");
  }

  // A finger: resting long opens the menu, moving sideways wipes the thing to show the buttons.
  down(event) {
    if (event.pointerType === "mouse" || !this.items.length) return;
    this.start = { x: event.clientX, y: event.clientY, from: this.shift, id: event.pointerId };
    this.sliding = false;
    clearTimeout(this.resting);
    this.resting = setTimeout(() => {
      this.swallow = true;
      this.start = null;
      this.show(event.clientX, event.clientY, false);
    }, LONG);
  }

  move(event) {
    if (!this.start || event.pointerId !== this.start.id) return;
    const dx = event.clientX - this.start.x;
    const dy = event.clientY - this.start.y;
    if (Math.hypot(dx, dy) > MOVED) clearTimeout(this.resting);
    if (!this.sliding) {
      if (Math.abs(dy) > MOVED) {  // the list is scrolled: no wiping
        this.start = null;
        return;
      }
      if (Math.abs(dx) <= MOVED) return;
      this.sliding = true;
      this.toggleAttribute("wiped", true);
      try {
        this.renderRoot.querySelector(".face").setPointerCapture(event.pointerId);  // the finger may leave the thing and go on wiping
      } catch {
        // a pointer the browser does not know any more: it wipes as long as it is over the thing
      }
    }
    this.settle = false;
    this.shift = Math.max(-this.width * 1.25, Math.min(0, this.start.from + dx));
  }

  up(event) {
    clearTimeout(this.resting);
    if (!this.start || event.pointerId !== this.start.id) return;
    const { from } = this.start;
    this.start = null;
    if (this.sliding) {
      this.swallow = true;
      this.settle = true;
      this.shift = this.shift < -this.width / 2 ? -this.width : 0;
      if (!this.shift) this.toggleAttribute("wiped", false);
      else this.closeBeside();
    } else if (from) {  // a tap on the thing while its buttons show: they go
      this.swallow = true;
      this.close();
    }
  }

  // While the buttons show, a press anywhere else closes them, as on an iPhone.
  closeBeside() {
    const beside = (event) => {
      if (event.composedPath().includes(this)) window.addEventListener("pointerdown", beside, { once: true, capture: true });
      else this.close();
    };
    window.addEventListener("pointerdown", beside, { once: true, capture: true });
  }

  close() {
    if (!this.shift) return;
    this.settle = true;
    this.shift = 0;
    setTimeout(() => { if (!this.shift) this.toggleAttribute("wiped", false); }, 240);
  }

  render() {
    return html`<div class="face ${this.settle ? "settle" : ""}" style=${`translate: ${this.shift}px 0`} @contextmenu=${this.asked}
      @pointerdown=${this.down} @pointermove=${this.move} @pointerup=${this.up} @pointercancel=${this.up}><slot></slot></div>
      ${this.shift ? html`<div class="swipe" aria-hidden="true" style=${`width: ${-this.shift}px`} @click=${this.chose}>
        ${this.wiped.map(([value, text, kind]) => html`<button type="button" tabindex="-1" class=${kind || ""} data-value=${value}>${text}</button>`)}</div>` : nothing}
      <div popover="auto" role="menu" aria-label=${this.label || nothing} @toggle=${this.toggled} @keydown=${this.keyed} @click=${this.chose}>
        ${this.items.map(([value, text, kind]) => html`<button type="button" role="menuitem" class="item ${kind || ""}" data-value=${value}>${text}</button>`)}</div>`;
  }
}

if (!customElements.get("ui-actions")) customElements.define("ui-actions", UiActions);
