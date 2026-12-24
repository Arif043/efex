// Choosing widgets for the home screen, as on macOS: the right mouse button or a long touch beside the tiles
// offers "Add widgets …", which opens the gallery of every widget the workspace and its apps have: side by side
// under their app, each as it is now in the size chosen, with its whole title under it. A press on one, or on
// its plus, puts it on the home screen. On a widget the same gesture offers its other sizes and taking it away. What is
// chosen belongs to this browser, like the order of the tiles (layout.js). It is the element <efex-widget-menu>;
// `catalog` is every widget there is by "app:name", `chose` is told what was asked: {add: key, size},
// {resize: id, size} or {remove: id}.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { addIcons } from "../ui/icons.js";
import { appIcon } from "./icons.js";
import { Page } from "./page.js";
import { menuStyles } from "./styles-menu.js";
import { iconStyles, pageStyles } from "./styles-page.js";
import { t } from "./texts.js";
import { spoken } from "./widget.js";

const SIZES = { small: "Small", medium: "Medium", large: "Large" };
// A size as a drawing of its shape: three of them fit under the smallest widget, in any language.
addIcons({ "size-small": "M8 8h8v8H8z", "size-medium": "M3 8h18v8H3z", "size-large": "M4 4h16v16H4z" });
const MENU_WIDTH = 230;

export class EfexWidgetMenu extends Page {
  static properties = { ...Page.properties, catalog: { attribute: false }, chose: { attribute: false }, menu: { state: true },
    gallery: { state: true }, picked: { state: true } };
  static styles = [pageStyles, iconStyles, menuStyles, css`
    section { display: grid; gap: 14px; padding-top: 6px; }
    section + section { margin-top: 28px; }
    h3 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 0.95rem; }
    h3 .app-icon.small { width: 22px; border-radius: 6px; font-size: 0.72rem; }
    /* A small widget takes one column, a medium or large one two, as on the home screen it takes 2 or 4 tiles. */
    .grid { --gap: 16px; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 24px var(--gap); align-items: start; }
    /* Title and sizes stay right under their widget, also beside a larger one. The field is what a medium one measures its height by. */
    .choice { display: grid; align-content: start; gap: 8px; justify-items: center; min-width: 0; container-type: inline-size; }
    .choice.medium, .choice.large { grid-column: span 2; }
    .preview { position: relative; width: 100%; aspect-ratio: 1; }
    .preview.medium { aspect-ratio: auto; height: calc((100cqw - var(--gap)) / 2); }  /* as high as a small one beside it */
    .add { position: absolute; top: -8px; left: -8px; border-radius: 50%; box-shadow: 0 0 0 2.5px var(--ui-ground); }
    /* The plus is a sign more than a target: a press anywhere on the widget adds it, so it stays small on a touch screen too. */
    .add { --ui-height: 24px; --ui-icon: 15px; }
    /* Room for two lines, so the sizes of a row stand on one line whether a title is short or long. */
    .name { max-width: 100%; min-height: 2.6em; text-align: center; font-size: 0.82rem; line-height: 1.3; font-weight: 600; overflow-wrap: anywhere; }
    @media (max-width: 380px) { .grid { grid-template-columns: 1fr 1fr; --gap: 12px; } }`];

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

  // One widget of the gallery: as it is now, in the size chosen, with its plus, its whole title and the sizes it
  // has. A press anywhere on it adds it, as its plus does.
  choice(spec) {
    const size = this.picked[spec.key] || spec.sizes[0];
    const sizes = spec.sizes.map((one) => [one, t(SIZES[one]), html`<ui-icon name="size-${one}"></ui-icon>`]);
    const pick = (event) => { this.picked = { ...this.picked, [spec.key]: event.currentTarget.value }; };
    const add = () => { this.gallery = false; this.chose({ add: spec.key, size }); };
    return html`<div class="choice ${size}">
      <div class="preview ${size}"><efex-widget .spec=${{ ...spec, size }} .server=${this.server} .go=${add}></efex-widget>
        <ui-button class="add" icon kind="filled" label=${`${t("Add")}: ${spoken(spec.title)}`} @click=${add}><ui-icon name="plus"></ui-icon></ui-button></div>
      <span class="name">${spoken(spec.title)}</span>
      ${sizes.length > 1 ? html`<ui-segmented compact label=${t("Size")} .options=${sizes} .value=${size} @change=${pick}></ui-segmented>` : nothing}</div>`;
  }

  get sheet() {
    const byApp = new Map();
    for (const spec of this.catalog.values()) byApp.set(spec.app, [...(byApp.get(spec.app) || []), spec]);
    const close = () => { this.gallery = false; };
    const body = byApp.size ? [...byApp].map(([app, specs]) => html`<section><h3>${appIcon(app, "small")}${app.title}</h3><div class="grid">${specs.map((spec) => this.choice(spec))}</div></section>`)
      : html`<p class="foot">${t("No app offers a widget yet. An app names its widgets in its app.json.")}</p>`;
    return html`<ui-sheet open wide heading=${t("Widgets")} @close=${close}>${body}
      <ui-button slot="start" @click=${close}>${t("Done")}</ui-button></ui-sheet>`;
  }

  render() {
    return html`${this.menu ? this.list : nothing}${this.gallery ? this.sheet : nothing}`;
  }
}

if (!customElements.get("efex-widget-menu")) customElements.define("efex-widget-menu", EfexWidgetMenu);
