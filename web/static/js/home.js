// The app menu: one tile per app, as on a phone's home screen. Eight tiles are the workspace's own:
// the context every app shares (notes and files), the inbox, with the number of what waits, the automations, the files
// of the apps, the vault, the record, the users and the settings. A tile is dragged to another place, or onto
// another tile to make a folder of the two (drag.js, folders.js); this browser keeps how they are arranged
// (layout.js). It is the element <aios-home>.
import { html, nothing } from "../kit/vendor/lit.js";
import { Drag } from "./drag.js";
import { folderOpened, folderTile } from "./folders.js";
import { arrive, fold, gather, glide, places, unfold, vanish } from "./home-motion.js";
import { appIcon, picture } from "./icons.js";
import { arranged, idOf, isFolder, joined, keep, kept, moved, renamed } from "./layout.js";
import { entered } from "./lead.js";
import { Page, say } from "./page.js";
import { homeStyles } from "./styles-home.js";
import { iconStyles, pageStyles } from "./styles-page.js";
import { t } from "./texts.js";
import { myself } from "./accounts.js";
import "./install.js";
import "./tile-menu.js";

// The context is drawn by a module of the workspace itself, mounted like the module of an app.
export const NOTES = { name: "_notes", title: "Context", icon: "notes", colour: "#8b5cf6", picture: picture("knowledge"), base: "", module: "js/notes/app.js" };
export const INBOX = { name: "_inbox", title: "Inbox", icon: "inbox", colour: "#ff453a", picture: picture("inbox") };
export const USERS = { name: "_users", title: "Users", icon: "customers", colour: "#f76707", picture: picture("users") };
export const VAULT = { name: "_vault", title: "Vault", icon: "lock", colour: "#b07a45", picture: picture("vault") };
export const AUTOMATIONS = { name: "_automations", title: "Automation", icon: "bolt", colour: "#f97316", picture: picture("automations") };
export const RECORD = { name: "_record", title: "Record", icon: "list", colour: "#64748b", picture: picture("record") };
export const FILES = { name: "_files", title: "Files", icon: "folder", colour: "#f5b014", picture: picture("files") };
export const SETTINGS = { name: "_settings", title: "Settings", icon: "settings", colour: "#8e8e93", picture: picture("settings") };
const HOLD_MS = 520;
// The workspace's own tiles, each with where it leads.
const OWN = [[NOTES, `${NOTES.name}/`], [INBOX, INBOX.name], [AUTOMATIONS, AUTOMATIONS.name], [FILES, FILES.name], [VAULT, VAULT.name], [RECORD, RECORD.name], [USERS, USERS.name], [SETTINGS, SETTINGS.name]];

export class AiosHome extends Page {
  // data: the root and its apps. open: name -> how many points an app's check reports, the number on its tile. waiting: how much waits in the inbox.
  // layout: how the tiles are arranged, as this browser keeps it. opened: the folder that is open, or "".
  static properties = { ...Page.properties, data: { attribute: false }, open: { attribute: false }, waiting: { type: Number },
    layout: { state: true }, opened: { state: true }, admin: { state: true } };
  static styles = [pageStyles, iconStyles, homeStyles];

  constructor() {
    super();
    Object.assign(this, { layout: kept(), opened: "", stood: null, drag: new Drag(() => this.renderRoot, (id, aim, where) => this.arrange(id, aim, where)) });
    this.staying = { handleEvent: (event) => this.drag.hold(event), passive: false };  // may keep the page from scrolling
  }

  // Every tile there is, by its name: the apps, then the workspace's own.
  get tiles() {
    const { data } = this;
    const apps = data.apps.map((app) => [app.name, { app, target: `${app.name}/`, title: app.title, badge: this.open[app.name] || "", own: false }]);
    const own = OWN.map(([app, target]) => [app.name, { app, target, title: t(app.title), badge: app === INBOX ? this.waiting || "" : "", own: true }]);
    return new Map(data.initialized ? [...apps, ...own] : apps);
  }

  // A tile was let go: onto another one, or beside one (drag.js). What comes of it is kept by this browser. The
  // tiles glide to their new places, the one that was dragged from where it was let go.
  arrange(id, aim, where) {
    this.stood = places(this.renderRoot).set(id, where);
    const now = arranged(this.layout, [...this.tiles.keys()]);
    this.kept("into" in aim ? joined(now, id, aim.into, t("Folder")) : moved(now, id, aim.beside, aim.after));
  }

  kept(layout) {
    this.layout = layout;
    keep(layout);
    if (this.opened && !layout.some((entry) => idOf(entry) === this.opened)) {  // the open folder is given up
      vanish(this.renderRoot.querySelector(".opened"));
      this.opened = "";
    }
  }

  name(folder, name) {
    this.kept(renamed(arranged(this.layout, [...this.tiles.keys()]), folder, name));
  }

  // Where the tile of a folder stands in the menu, for the folder to open out of it and close into it.
  tileOf(folder) {
    return this.renderRoot.querySelector(`.menu > .tiles > [data-id="${folder}"] .tile-icon`)?.getBoundingClientRect();
  }

  // Opens the folder, or with "" closes the one that is open.
  async unfold(folder) {
    if (this.drag.done) return;
    if (!folder) await fold(this.renderRoot.querySelector(".panel"), this.tileOf(this.opened));
    this.opened = folder;
  }

  firstUpdated() {
    arrive(this.renderRoot);
    myself().then((me) => { this.admin = Boolean(me.admin); }, () => {});  // only an administrator takes new apps in
  }

  updated(changed) {
    if (changed.has("layout") && this.stood) {
      glide(this.renderRoot, this.stood);
      gather(this.renderRoot, this.stood);
    }
    this.stood = null;
    if (changed.has("opened") && this.opened) unfold(this.renderRoot.querySelector(".panel"), this.tileOf(this.opened));
  }

  // Opens what a tile stands for. The page grows from the tile that was tapped, as an app does on a phone.
  start(tile, target) {
    const box = tile.querySelector(".app-icon").getBoundingClientRect();
    say(this, "origin", { x: box.left + box.width / 2, y: box.top + box.height / 2 });
    this.opened = "";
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
      click: (event) => { if (held) held = false; else if (!this.drag.done) this.start(event.currentTarget, target); } };
  }

  // own: a tile of the workspace itself. An app's tile has a menu besides: clone, name and purpose, remove.
  // Below the tiles an administrator adds an app (install.js).
  tile(id, { app, target, title, badge, own }) {
    const on = own ? { click: (event) => { if (!this.drag.done) this.start(event.currentTarget, target); } } : this.menuOf(app, target);
    return html`<li data-id=${id}><a class="tile" draggable="false" role="link" tabindex="0" title=${app.purpose || nothing} aria-haspopup=${own ? nothing : "menu"} @click=${on.click} @keydown=${entered}
      @contextmenu=${on.contextmenu} @pointerdown=${on.pointerdown} @pointerup=${on.stop} @pointermove=${on.stop} @pointercancel=${on.stop}>
      <span class="tile-icon">${appIcon(app)}${badge ? html`<i class="badge" aria-label=${`${badge} ${t("open")}`}>${badge}</i>` : nothing}</span>
      <span class="tile-name">${title}</span></a></li>`;
  }

  get empty() {
    const { data } = this;
    if (data.initialized && data.apps.length) return nothing;
    return data.initialized
      ? html`<p class="hint">${t(this.admin ? "No app yet. Add one from a ZIP file or a Git repository." : "No app yet. An administrator adds them.")}</p>`
      : html`<p class="hint">${t("This folder is no workspace yet.")}<code>${data.root}</code>
          <ui-button kind="filled" @click=${() => this.act("init")}>${t("Create workspace")}</ui-button></p>`;
  }

  render() {
    const { data, drag, tiles } = this;
    const layout = arranged(this.layout, [...tiles.keys()]);
    const opened = layout.find((entry) => isFolder(entry) && entry.id === this.opened);
    return html`<h1>${data.title || "aios"}</h1>
      <div class="menu" @pointerdown=${(event) => drag.down(event)} @pointermove=${(event) => drag.move(event)} @pointerup=${() => drag.up()} @pointercancel=${() => drag.end()}
        @touchmove=${this.staying}>
        <ul class="tiles">${layout.map((entry) => (isFolder(entry) ? folderTile(this, entry, tiles) : this.tile(entry, tiles.get(entry))))}</ul>
        ${opened ? folderOpened(this, opened, tiles) : nothing}
      </div>${this.empty}${this.note}
      ${this.admin && data.initialized ? html`<div class="adding"><aios-install base=${this.host.base}></aios-install></div>` : nothing}
      <aios-app-actions .run=${this.run}></aios-app-actions>`;
  }
}

if (!customElements.get("aios-home")) customElements.define("aios-home", AiosHome);
