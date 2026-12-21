// Choosing widgets for the home screen, as on macOS: the right mouse button or a long touch beside the tiles
// offers "Add widgets …", which opens the gallery of every widget the workspace and its apps have, each shown as
// it is now in the size chosen. On a widget the same gesture offers its other sizes and taking it away. What is
// chosen belongs to this browser, like the order of the tiles (layout.js). It is the element <efex-widget-menu>;
// `catalog` is every widget there is by "app:name", `chose` is told what was asked: {add: key, size},
// {resize: id, size} or {remove: id}.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { Page } from "./page.js";
import { menuStyles } from "./styles-menu.js";
import { pageStyles } from "./styles-page.js";
import { t } from "./texts.js";
import "./widget.js";

const SIZES = { small: "Small", medium: "Medium", large: "Large" };
const MENU_WIDTH = 230;

export class EfexWidgetMenu extends Page {
  static properties = { ...Page.properties, catalog: { attribute: false }, chose: { attribute: false }, menu: { state: true },
    gallery: { state: true }, picked: { state: true } };
  static styles = [pageStyles, menuStyles, css`
    section { display: grid; gap: 8px; }
    h3 { margin: 6px 0 0; font-size: 0.95rem; }
    .choice { display: flex; flex-wrap: wrap; align-items: end; gap: 14px; padding-bottom: 10px; }
    .preview { flex: none; max-width: 100%; }
    .preview.small { width: 170px; height: 170px; }
    .preview.medium { width: 356px; height: 170px; }
    .preview.large { width: 356px; height: 356px; }
    .acts { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }`];

  constructor() {
    super();
    Object.assign(this, { menu: null, gallery: false, picked: {} });
  }

  // Opens the menu where the pointer is, or in the middle of what was touched. entry: the widget it is about, or none.
  open(event, entry = null, element = null) {
    event?.preventDefault();
    const box = element?.getBoundingClientRect();
    const at = event?.clientX ? { x: event.clientX, y: event.clientY } : box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: innerWidth / 2, y: innerHeight / 3 };
    this.menu = { entry, x: Math.min(at.x, innerWidth - MENU_WIDTH), y: Math.min(at.y, innerHeight - 220) };
    this.updateComplete.then(() => this.renderRoot.querySelector(".menu button")?.focus());
  }

  keyed(event) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const items = [...event.currentTarget.querySelectorAll("button")];
    if (event.key === "Escape") this.menu = null;
    if (step) items[(items.indexOf(event.target) + step + items.length) % items.length].focus();
  }

  done(asked) {
    this.menu = null;
    this.chose(asked);
  }

  get list() {
    const { entry } = this.menu;
    const sizes = entry ? this.catalog.get(entry.widget)?.sizes.filter((size) => size !== entry.size) || [] : [];
    const close = () => { this.menu = null; };
    return html`<div class="menu-back" @click=${close} @contextmenu=${(event) => { event.preventDefault(); close(); }} @keydown=${this.keyed}>
      <div class="menu" role="menu" style="left:${this.menu.x}px;top:${this.menu.y}px" @click=${(event) => event.stopPropagation()}>
        ${sizes.map((size) => html`<button role="menuitem" @click=${() => this.done({ resize: entry.id, size })}>${t(SIZES[size])}</button>`)}
        <button role="menuitem" @click=${() => { this.menu = null; this.gallery = true; }}>${t("Add widgets …")}</button>
        ${entry ? html`<button role="menuitem" class="bad" @click=${() => this.done({ remove: entry.id })}>${t("Remove widget")}</button>` : nothing}
      </div></div>`;
  }

  // One widget of the gallery: as it is now, in the size chosen, the sizes it has and the way to add it.
  choice(spec) {
    const size = this.picked[spec.key] || spec.sizes[0];
    const sizes = spec.sizes.map((one) => [one, t(SIZES[one])]);
    const pick = (event) => { this.picked = { ...this.picked, [spec.key]: event.currentTarget.value }; };
    return html`<div class="choice">
      <div class="preview ${size}"><efex-widget .spec=${{ ...spec, size }} .server=${this.server}></efex-widget></div>
      <div class="acts">${sizes.length > 1 ? html`<ui-segmented label=${t("Size")} .options=${sizes} .value=${size} @change=${pick}></ui-segmented>` : nothing}
        <ui-button kind="filled" @click=${() => { this.gallery = false; this.chose({ add: spec.key, size }); }}>${t("Add")}</ui-button></div></div>`;
  }

  get sheet() {
    const byApp = new Map();
    for (const spec of this.catalog.values()) byApp.set(spec.app.title, [...(byApp.get(spec.app.title) || []), spec]);
    const close = () => { this.gallery = false; };
    const body = byApp.size ? [...byApp].map(([title, specs]) => html`<section><h3>${title}</h3>${specs.map((spec) => this.choice(spec))}</section>`)
      : html`<p class="foot">${t("No app offers a widget yet. An app names its widgets in its app.json.")}</p>`;
    return html`<ui-sheet open wide heading=${t("Widgets")} @close=${close}>${body}
      <ui-button slot="start" @click=${close}>${t("Done")}</ui-button></ui-sheet>`;
  }

  render() {
    return html`${this.menu ? this.list : nothing}${this.gallery ? this.sheet : nothing}`;
  }
}

if (!customElements.get("efex-widget-menu")) customElements.define("efex-widget-menu", EfexWidgetMenu);
