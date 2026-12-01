// The app menu: one tile per app, as on a phone's home screen. Eight tiles are the workspace's own:
// the knowledge base every app shares, the inbox, with the number of what waits, the automations, the files
// of the apps, the vault, the record, the users and the settings. It is the element <aios-home>.
import { html, nothing } from "../kit/vendor/lit.js";
import { appIcon, picture } from "./icons.js";
import { entered } from "./lead.js";
import { Page, say } from "./page.js";
import { homeStyles } from "./styles-home.js";
import { iconStyles, pageStyles } from "./styles-page.js";
import { t } from "./texts.js";
import "./tile-menu.js";

// The knowledge base is drawn by a module of the workspace itself, mounted like the module of an app.
export const NOTES = { name: "_notes", title: "Knowledge base", icon: "notes", colour: "#8b5cf6", picture: picture("knowledge"), base: "", module: "js/notes/app.js" };
export const INBOX = { name: "_inbox", title: "Inbox", icon: "inbox", colour: "#ff453a", picture: picture("inbox") };
export const USERS = { name: "_users", title: "Users", icon: "customers", colour: "#f76707", picture: picture("users") };
export const VAULT = { name: "_vault", title: "Vault", icon: "lock", colour: "#b07a45", picture: picture("vault") };
export const AUTOMATIONS = { name: "_automations", title: "Automation", icon: "bolt", colour: "#0ea5a4" };
export const RECORD = { name: "_record", title: "Record", icon: "list", colour: "#64748b" };
export const FILES = { name: "_files", title: "Files", icon: "folder", colour: "#f5b014", picture: picture("files") };
export const SETTINGS = { name: "_settings", title: "Settings", icon: "settings", colour: "#8e8e93", picture: picture("settings") };
const HOLD_MS = 520;

export class AiosHome extends Page {
  // data: the root and its apps. open: name -> how many points an app's check reports, the number on its tile. waiting: how much waits in the inbox.
  static properties = { ...Page.properties, data: { attribute: false }, open: { attribute: false }, waiting: { type: Number } };
  static styles = [pageStyles, iconStyles, homeStyles];

  // Opens what a tile stands for. The page grows from the tile that was tapped, as an app does on a phone.
  start(tile, target) {
    const box = tile.querySelector(".app-icon").getBoundingClientRect();
    say(this, "origin", { x: box.left + box.width / 2, y: box.top + box.height / 2 });
    this.host.go(target);
  }

  // What an app's tile answers to besides a tap: the right mouse button, the menu key, a long touch.
  menuOf(app, target) {
    let timer = 0;
    let held = false;
    const open = (tile, event) => this.renderRoot.querySelector("aios-app-actions").open(app, tile, event);
    return { stop: () => clearTimeout(timer), contextmenu: (event) => open(event.currentTarget, event),
      pointerdown: (event) => {
        held = false;
        const tile = event.currentTarget;
        if (event.pointerType !== "mouse") timer = setTimeout(() => { held = true; open(tile); }, HOLD_MS);
      },
      click: (event) => { if (held) held = false; else this.start(event.currentTarget, target); } };
  }

  // own: a tile of the workspace itself. An app's tile has a menu besides: clone, name and purpose, remove.
  tile(app, target, title, badge = "", own = true) {
    const on = own ? { click: (event) => this.start(event.currentTarget, target) } : this.menuOf(app, target);
    return html`<li><a class="tile" draggable="false" role="link" tabindex="0" title=${app.purpose || nothing} aria-haspopup=${own ? nothing : "menu"} @click=${on.click} @keydown=${entered}
      @contextmenu=${on.contextmenu} @pointerdown=${on.pointerdown} @pointerup=${on.stop} @pointermove=${on.stop} @pointercancel=${on.stop}>
      <span class="tile-icon">${appIcon(app)}${badge ? html`<i class="badge" aria-label=${`${badge} ${t("open")}`}>${badge}</i>` : nothing}</span>
      <span class="tile-name">${title}</span></a></li>`;
  }

  get empty() {
    const { data } = this;
    if (data.initialized && data.apps.length) return nothing;
    return data.initialized
      ? html`<p class="hint">${t("No app yet. Add one in a terminal:")}<code>aios.py add &lt;skill&gt; &lt;folder&gt;</code></p>`
      : html`<p class="hint">${t("This folder is no workspace yet.")}<code>${data.root}</code>
          <ui-button kind="filled" @click=${() => this.act("init")}>${t("Create workspace")}</ui-button></p>`;
  }

  render() {
    const { data } = this;
    const own = [[NOTES, `${NOTES.name}/`, ""], [INBOX, INBOX.name, this.waiting || ""], [AUTOMATIONS, AUTOMATIONS.name, ""], [FILES, FILES.name, ""], [VAULT, VAULT.name, ""], [RECORD, RECORD.name, ""], [USERS, USERS.name, ""], [SETTINGS, SETTINGS.name, ""]];
    return html`<h1>${data.title || "aios"}</h1>
      <ul class="tiles">
        ${data.apps.map((app) => this.tile(app, `${app.name}/`, app.title, this.open[app.name] || "", false))}
        ${data.initialized ? own.map(([app, target, badge]) => this.tile(app, target, t(app.title), badge)) : nothing}
      </ul>${this.empty}${this.note}
      <aios-app-actions .run=${this.run}></aios-app-actions>`;
  }
}

if (!customElements.get("aios-home")) customElements.define("aios-home", AiosHome);
