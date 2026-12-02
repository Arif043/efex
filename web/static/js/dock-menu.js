// What an app in the dock offers beyond showing it: quitting it. An app runs as its page and nothing else, so
// to quit it is what closing its window would be: the page is taken down with all it showed, and the next start
// builds it anew. What the app keeps, and what the host does for it without a page, goes on. It is the element
// <aios-dock-menu>: open(app, icon) shows the menu over that icon, and "quit" names the app that was chosen.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { say } from "./page.js";
import { menuStyles } from "./styles-menu.js";
import { t } from "./texts.js";

const WIDE = 210;  // as the menu is at the least (styles-menu.js)
const ABOVE = 90;  // where the menu stands when the dock has slid below the edge: over the place the dock comes up at

export class AiosDockMenu extends LitElement {
  // menu: the app it is about and where it stands, or nothing while it is closed.
  static properties = { menu: { state: true } };
  static styles = [menuStyles, css`.menu { font: 0.95rem/1.3 var(--ui-font, system-ui, sans-serif); }`];

  constructor() {
    super();
    this.menu = null;
  }

  // Over the icon, in the middle of it, and never beyond the edge of the window.
  async open(app, icon) {
    const box = icon.getBoundingClientRect();
    const left = Math.max(8, Math.min(innerWidth - WIDE - 8, box.left + box.width / 2 - WIDE / 2));
    this.menu = { app, left, bottom: Math.max(ABOVE, innerHeight - box.top + 14) };
    await this.updateComplete;
    this.renderRoot.querySelector("button").focus();
  }

  quit() {
    const { app } = this.menu;
    this.menu = null;
    say(this, "quit", app.name);
  }

  render() {
    const { menu } = this;
    if (!menu) return nothing;
    const close = () => { this.menu = null; };
    return html`<div class="menu-back" @click=${close} @contextmenu=${(event) => { event.preventDefault(); close(); }} @keydown=${(event) => { if (event.key === "Escape") close(); }}>
      <div class="menu" role="menu" aria-label=${menu.app.title} style="left:${menu.left}px;bottom:${menu.bottom}px;transform-origin:bottom center" @click=${(event) => event.stopPropagation()}>
        <button role="menuitem" @click=${this.quit}>${t("Quit")} „${menu.app.title}“</button></div></div>`;
  }
}

if (!customElements.get("aios-dock-menu")) customElements.define("aios-dock-menu", AiosDockMenu);
