// <ui-sheet heading open wide>: something to settle before going on, over the page. Its buttons go into the
// slots "start" (leave) and "end" (do it). At a desk it is a panel in the middle with its buttons below; on a
// phone it comes up from the lower edge with its buttons beside the title. Fires "close" when it is left,
// also with Escape or a touch beside it; whoever holds it then takes "open" away.
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

export class UiSheet extends LitElement {
  static properties = { heading: {}, open: { type: Boolean, reflect: true }, wide: { type: Boolean, reflect: true }, narrow: { type: Boolean, reflect: true } };
  static styles = [control, css`
    :host { display: contents; }  /* the sheet lies over the page and takes no place in it */
    /* The sheet hangs from a fixed height, not in the middle: when what it holds grows or shrinks, its lower edge
       moves and everything above stays where it is, under the pointer that changed it. */
    dialog { font: inherit; color: var(--ui-ink); border: 0; padding: 0; margin: min(12dvh, 96px) auto auto; width: min(520px, calc(100vw - 32px)); max-height: min(86dvh, 900px); border-radius: 12px;
      background: var(--ui-ground); box-shadow: 0 0 0 0.5px var(--ui-line), 0 24px 70px rgb(0 0 0 / 0.35); overflow: hidden; overscroll-behavior: contain; }
    :host([wide]) dialog { width: min(860px, calc(100vw - 32px)); }
    :host([narrow]) dialog { width: min(380px, calc(100vw - 32px)); }  /* a question with two answers (ask.js) */
    dialog[open] { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; }
    dialog:focus-visible { outline: none; }  /* the sheet itself is no control: focus shows on what is in it */
    dialog::backdrop { background: rgb(0 0 0 / 0.3); }
    h2 { margin: 0; padding: 18px 20px 10px; font: 600 15px/1.3 var(--ui-font); }
    .body { overflow-y: auto; overscroll-behavior: contain; padding: 4px 20px 8px; display: grid; gap: 16px; align-content: start; }  /* at its end the page behind does not scroll on */
    .acts { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px 18px; }
    /* On a phone: from the lower edge, the title in the middle of the bar that holds the two buttons. */
    @media (pointer: coarse) {
      dialog { width: 100vw; max-width: 100vw; margin: auto 0 0; border-radius: 16px 16px 0 0; max-height: 92dvh; }
      :host([wide]) dialog { width: 100vw; }
      dialog[open] { grid-template-rows: auto minmax(0, 1fr); }
      h2, .acts { grid-row: 1; grid-column: 1; }
      h2 { justify-self: center; align-self: center; padding: 0 90px; font-size: var(--ui-size); text-align: center; pointer-events: none; }
      .acts { justify-content: space-between; padding: 8px; }
      .body { grid-row: 2; padding: 8px 16px calc(24px + env(safe-area-inset-bottom)); }
    }
    @media (prefers-reduced-motion: no-preference) {
      dialog[open] { animation: arrive 260ms cubic-bezier(0.16, 1, 0.3, 1); }
      @keyframes arrive { from { opacity: 0; transform: translateY(24px) scale(0.98); } }
    }`];

  updated() {
    const dialog = this.renderRoot.querySelector("dialog");
    if (this.open && !dialog.open) dialog.showModal();
    if (!this.open && dialog.open) dialog.close();
  }

  // A touch on the dimmed page beside the sheet leaves it, as Escape does.
  beside(event) {
    if (event.target === event.currentTarget) event.currentTarget.close();
  }

  left() {
    if (this.open) told(this, "close");
  }

  render() {
    return html`<dialog aria-label=${this.heading || ""} @close=${this.left} @click=${this.beside}><h2>${this.heading}</h2>
      <div class="body"><slot></slot></div><div class="acts"><slot name="start"></slot><slot name="end"></slot></div></dialog>`;
  }
}

if (!customElements.get("ui-sheet")) customElements.define("ui-sheet", UiSheet);
