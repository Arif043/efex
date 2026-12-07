// <ui-split aside-open aside-main>: the frame of an app, as a split view of an iPad. Three places, each a
// child of its own: the slot "sidebar" (a <ui-sidebar>), the page (no slot) and the slot "aside" (what stands
// beside the page, e.g. the chat). The split only places them, with a line between; what is inside each draws itself
// and scrolls itself.
//
// "aside-open": the aside is shown beside the page; without it, it is hidden but stays where it is (a chat keeps
// what was written). "aside-main": the aside takes the middle and the page becomes a narrow rail beside it, e.g.
// when the chat is the first page.
//
// As the window narrows, places give way: up to 1100px the aside lies over the page from the right edge and the
// rail of "aside-main" goes; up to 720px the sidebar becomes the tab bar at the lower edge and the aside covers
// the window. The widths: --ui-sidebar-width (232px), --ui-aside-width (400px).
import { LitElement, css, html } from "../kit/vendor/lit.js";

export class UiSplit extends LitElement {
  static properties = { asideOpen: { type: Boolean, reflect: true, attribute: "aside-open" }, asideMain: { type: Boolean, reflect: true, attribute: "aside-main" } };
  static styles = css`
    :host { display: block; height: 100%; min-height: 0; overflow: hidden; --side: var(--ui-sidebar-width, 232px); --aside: var(--ui-aside-width, 400px); }
    .split { display: grid; height: 100%; grid-template-columns: var(--side) minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); grid-template-areas: "side main"; }
    .side, .main, .aside { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); min-width: 0; min-height: 0; overflow: hidden; }
    .side { grid-area: side; position: relative; z-index: 1; }
    .main { grid-area: main; }
    .aside { grid-area: aside; display: none; background: var(--ui-group); box-shadow: inset 0.5px 0 0 var(--ui-line); }
    ::slotted(*) { min-width: 0; min-height: 0; }

    :host([aside-open]) .split { grid-template-columns: var(--side) minmax(0, 1fr) var(--aside); grid-template-areas: "side main aside"; }
    :host([aside-open]) .aside, :host([aside-main]) .aside { display: grid; }
    :host([aside-main]) .split { grid-template-columns: var(--side) minmax(0, 1fr) minmax(260px, 340px); grid-template-areas: "side aside main"; }
    :host([aside-main]) .aside { background: transparent; box-shadow: none; }
    :host([aside-main]) .main { box-shadow: inset 0.5px 0 0 var(--ui-line); }

    @media (max-width: 1100px) {
      :host([aside-open]) .split { grid-template-columns: var(--side) minmax(0, 1fr); grid-template-areas: "side main"; }
      :host([aside-open]:not([aside-main])) .aside { position: fixed; inset: 0 0 0 auto; width: min(420px, 100vw); z-index: 5; box-shadow: var(--ui-float); }
      :host([aside-main]) .split { grid-template-columns: var(--side) minmax(0, 1fr); grid-template-areas: "side aside"; }
      :host([aside-main]) .main { display: none; }
    }
    @media (max-width: 720px) {
      .split, :host([aside-open]) .split { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; grid-template-areas: "main" "side"; }
      :host([aside-main]) .split { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; grid-template-areas: "aside" "side"; }
      :host([aside-open]:not([aside-main])) .aside { inset: 0; width: 100vw; }
    }`;

  render() {
    return html`<div class="split"><div class="side"><slot name="sidebar"></slot></div><div class="main"><slot></slot></div>
      <div class="aside"><slot name="aside"></slot></div></div>`;
  }
}

if (!customElements.get("ui-split")) customElements.define("ui-split", UiSplit);
