// The app menu: one tile per app, as on a phone's home screen. Eleven tiles are the workspace's own:
// the context every app shares (notes and files), the inbox, with the number of what waits, the automations, the files
// of the apps, the Skill Store, the vault, the backups, the record, the activity monitor, the users and the settings. A tile is dragged to another place, or onto
// another tile to make a folder of the two (drag.js, folders.js); this browser keeps how they are arranged
// (layout.js). Beside the tiles lie the widgets chosen in this browser (widget.js): the right mouse button or a
// long touch beside the tiles opens their gallery (widget-menu.js). The menu has pages, as on a phone (pages.js):
// each as large as the screen, swiped through, or turned with the arrow keys and the dots under them. A tile
// carried to the side of the screen turns the page, and beyond the last one it begins a new one: while a tile is
// carried, the edges of the pages beside this one stand at the sides, and the one it rests at lights up. It is
// the element <efex-home>.
import { html, nothing } from "../kit/vendor/lit.js";
import { Drag } from "./drag.js";
import { folderOpened, folderTile } from "./folders.js";
import { arrive, fold, gather, glide, places, unfold, vanish } from "./home-motion.js";
import { appIcon, icon, picture } from "./icons.js";
import { Accounts } from "./accounts.js";
import { Api } from "./api.js";
import { arranged, idOf, isFolder, isWidget, joined, keep, keepSpots, kept, keptSpots, kindOf, moved, renamed, resized, withWidget, withoutWidget } from "./layout.js";
import { cellsOf, grid, laid, put, roomOn, spotsOf } from "./pages.js";
import { entered } from "./lead.js";
import { Page, say } from "./page.js";
import { homeStyles } from "./styles-home.js";
import { iconStyles, pageStyles } from "./styles-page.js";
import { t } from "./texts.js";
import { search } from "../ui/spotlight.js";
import "./tile-menu.js";
import "./widget-menu.js";

// The context is drawn by a module of the workspace itself, mounted like the module of an app.
export const NOTES = { name: "_notes", title: "Context", icon: "notes", colour: "#8b5cf6", picture: picture("knowledge"), base: "", module: "js/notes/app.js" };
export const INBOX = { name: "_inbox", title: "Inbox", icon: "inbox", colour: "#ff453a", picture: picture("inbox") };
export const USERS = { name: "_users", title: "Users", icon: "customers", colour: "#f76707", picture: picture("users") };
export const STORE = { name: "_store", title: "Skill Store", icon: "bag", colour: "#0a84ff", picture: picture("store") };
export const VAULT = { name: "_vault", title: "Vault", icon: "lock", colour: "#b07a45", picture: picture("vault") };
export const BACKUPS = { name: "_backups", title: "Backups", icon: "archive", colour: "#1f7a5a", picture: picture("backups") };
export const AUTOMATIONS = { name: "_automations", title: "Automation", icon: "bolt", colour: "#f97316", picture: picture("automations") };
export const RECORD = { name: "_record", title: "Record", icon: "list", colour: "#64748b", picture: picture("record") };
export const MONITOR = { name: "_monitor", title: "Activity Monitor", icon: "activity", colour: "#1f2329", picture: picture("monitor") };
export const FILES = { name: "_files", title: "Files", icon: "folder", colour: "#f5b014", picture: picture("files") };
export const SETTINGS = { name: "_settings", title: "Settings", icon: "settings", colour: "#8e8e93", picture: picture("settings") };
const HOLD_MS = 520;
const TURN_MS = 600;  // how long a tile that is carried rests at the side of the screen before the page turns
const SIDE = 44;      // pixels at each side of the pages where a tile that is carried turns the page

// The cells of the menu: a phone's, and a wider window's (styles-home.js draws the same).
const CELLS = { narrow: { row: 92, gapX: 6, gapY: 26, wide: false }, wide: { cell: 112, row: 104, gapX: 12, gapY: 34, wide: true } };
const cells = () => CELLS[matchMedia("(min-width: 720px)").matches ? "wide" : "narrow"];
// The workspace's own tiles, each with where it leads.
const OWN = [[NOTES, `${NOTES.name}/`], [INBOX, INBOX.name], [AUTOMATIONS, AUTOMATIONS.name], [FILES, FILES.name], [STORE, STORE.name], [VAULT, VAULT.name], [BACKUPS, BACKUPS.name], [RECORD, RECORD.name], [MONITOR, MONITOR.name], [USERS, USERS.name], [SETTINGS, SETTINGS.name]];

export class EfexHome extends Page {
  // data: the root and its apps. open: name -> how many points an app's check reports, the number on its tile. waiting: how much waits in the inbox.
  // layout: how the tiles are arranged, as this browser keeps it. opened: the folder that is open, or "".
  static properties = { ...Page.properties, data: { attribute: false }, open: { attribute: false }, waiting: { type: Number },
    layout: { state: true }, opened: { state: true }, fit: { state: true }, at: { state: true }, admin: { state: true } };
  static styles = [pageStyles, iconStyles, homeStyles];

  constructor() {
    super();
    const kind = kindOf();
    Object.assign(this, { kind, layout: kept(kind), spots: keptSpots(kind), opened: "", stood: null, fit: null, at: 0, pages: [],
      drag: new Drag(() => this.renderRoot, (id, aim, where) => this.arrange(id, aim, where), (x) => this.side(x), (from, aim) => this.preview(from, aim),
        (corner, id) => this.spot(corner, id), (id) => this.leave(id)) });
    this.sized = new ResizeObserver(() => this.measure());
    this.staying = { handleEvent: (event) => this.drag.hold(event), passive: false };  // may keep the page from scrolling
  }

  // Every tile there is, by its name: the apps, then the workspace's own.
  get tiles() {
    const { data } = this;
    const apps = data.apps.map((app) => [app.name, { app, target: `${app.name}/`, title: app.title, badge: this.open[app.name] || "", own: false }]);
    const own = OWN.map(([app, target]) => [app.name, { app, target, title: t(app.title), badge: app === INBOX ? this.waiting || "" : "", own: true }]);
    return new Map(data.initialized ? [...apps, ...own] : apps);
  }

  // Every widget there is, by "app:name": the workspace's ("_") and those of its apps, as a widget draws them.
  get widgets() {
    const { data } = this;
    const base = this.host.base;
    const own = { name: "_", title: data.title || "efex", icon: "apps", colour: "#0a84ff" };
    const of = (app, url, given) => (given || []).map((widget) => [`${app.name}:${widget.name}`,
      { ...widget, key: `${app.name}:${widget.name}`, url, app }]);
    return new Map(data.initialized ? [...of(own, base, data.widgets), ...data.apps.flatMap((app) => of(app, `${base}${app.base}`, app.widgets))] : []);
  }

  // What the widget menu was asked: a widget added, another size, one taken away (widget-menu.js).
  // A new widget takes the first free place of the page in sight, or its top left with the others making room; a
  // widget made larger stays where it is and the others make room.
  chose({ add, resize, remove, size }) {
    const now = arranged(this.layout, [...this.tiles.keys()], this.sizes);
    if (remove) return this.kept(withoutWidget(now, remove));
    const spots = this.placedNow;
    const { columns, rows } = this.fit || { columns: 4, rows: 4 };
    if (resize) {
      const next = resized(now, resize, size);
      return this.kept(next, put(next, spots, resize, spots[resize] || { page: this.at, column: 0, row: 0 }, columns, rows));
    }
    const id = `w-${Date.now().toString(36)}`;
    const next = withWidget(now, add, size, null, id);
    const free = roomOn(now, spots, this.at, next.find((entry) => idOf(entry) === id), columns, rows);
    this.kept(next, put(next, spots, id, { page: this.at, column: free?.[0] || 0, row: free?.[1] || 0 }, columns, rows));
  }

  // Where everything was placed; before anything was, where it stands now.
  get placedNow() {
    return Object.keys(this.spots).length ? this.spots : spotsOf(this.pages);
  }

  get sizes() {
    return new Map([...this.widgets].map(([key, spec]) => [key, spec.sizes]));
  }

  // The menu of widgets: beside the tiles it offers the gallery, on a widget its sizes and taking it away.
  widgetMenu(event, entry = null, element = null) {
    this.renderRoot.querySelector("efex-widget-menu").open(event, entry, element);
  }

  // A widget opens its app at the place it names; the workspace's open a place of the workspace.
  goTo(spec) {
    return (place, element) => {
      if (this.drag.done) return;
      const box = element.getBoundingClientRect();
      say(this, "origin", { x: box.left + box.width / 2, y: box.top + box.height / 2 });
      this.opened = "";
      this.host.go(spec.app.name === "_" ? place : `${spec.app.name}/${place}`);
    };
  }

  // A widget in the menu: dragged like a tile, a long touch or the right mouse button opens its menu.
  widget(entry, spec, area = "") {
    let timer = 0;
    const stop = () => clearTimeout(timer);
    const down = (event) => {
      const element = event.currentTarget;
      if (event.pointerType !== "mouse") timer = setTimeout(() => this.widgetMenu(null, entry, element), HOLD_MS);
    };
    const menu = (event) => { event.stopPropagation(); this.widgetMenu(event, entry, event.currentTarget); };
    return html`<li data-id=${entry.id} class="is-widget ${entry.size}" style=${area} @contextmenu=${menu} @pointerdown=${down} @pointerup=${stop} @pointermove=${stop} @pointercancel=${stop}>
      <div class="tile-icon"><efex-widget .spec=${{ ...spec, size: entry.size }} .server=${this.host.server} .go=${this.goTo(spec)}></efex-widget></div></li>`;
  }

  // Beside the tiles, anywhere on the page the home screen lies on: the right mouse button, or a long touch,
  // opens the menu of widgets. Not on a tile or a widget, and not in what lies over the menu.
  connectedCallback() {
    super.connectedCallback();
    new Accounts(this.host.server).myself().then((me) => { this.admin = Boolean(me.admin); }, () => {});  // who may take a first app in
    const free = (event) => !event.composedPath().some((element) => element.dataset?.id
      || element.matches?.(".opened, ui-sheet, .menu-back, efex-app-actions, efex-widget-menu, input, textarea"));
    const stop = () => clearTimeout(this.waited);
    const on = { contextmenu: (event) => { if (free(event)) this.widgetMenu(event); }, pointermove: stop, pointerup: stop, pointercancel: stop,
      pointerdown: (event) => { if (event.pointerType !== "mouse" && free(event)) this.waited = setTimeout(() => this.widgetMenu(null), HOLD_MS); } };
    this.area = this.parentElement || this;
    this.listening = Object.entries(on);
    for (const [name, handler] of this.listening) this.area.addEventListener(name, handler);
    this.turning = (event) => this.keyed(event);
    addEventListener("keydown", this.turning);
    this.sized.observe(this.area);
    this.looked = () => { if (document.visibilityState === "visible") this.fetched(); };
    document.addEventListener("visibilitychange", this.looked);
    this.fetched();
  }

  // The arrangement of this kind of device as the workspace keeps it for the person signed in. One it does not
  // keep yet begins as this browser's and is kept from then on.
  async fetched() {
    const { kind } = this;
    const api = new Api(this.host.base, this.host.server);
    try {
      const kept = JSON.parse(await api.said("home", [kind]) || "{}");
      if (kind !== this.kind || this.drag.ghost || this.saving) return;  // changed meanwhile: what is here now counts
      if (!kept.layout) return this.save();
      this.layout = kept.layout;
      this.spots = kept.spots || {};
      keep(this.layout, kind);
      keepSpots(this.spots, kind);
    } catch {
      // the workspace cannot be asked now: this browser's copy stands
    }
  }

  // Keeps the arrangement in the workspace, a moment after the last change.
  save() {
    clearTimeout(this.saving);
    const { kind } = this;
    this.saving = setTimeout(() => {
      this.saving = 0;
      if (!this.data?.initialized) return;
      const layout = arranged(this.layout, [...this.tiles.keys()], this.sizes);
      new Api(this.host.base, this.host.server).said("home", [kind], { set: true }, JSON.stringify({ layout, spots: this.spots })).catch(() => {});
    }, 400);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this.waited);
    clearTimeout(this.resting);
    for (const [name, handler] of this.listening) this.area.removeEventListener(name, handler);
    removeEventListener("keydown", this.turning);
    document.removeEventListener("visibilitychange", this.looked);
    this.sized.disconnect();
  }

  get pager() {
    return this.renderRoot.querySelector(".pager");
  }

  // How many cells fit on a page: as many columns as its width holds, as many rows as fit above the dots and the
  // dock. A page fills the screen; its padding (styles-home.js) is the room around its tiles.
  measure() {
    const page = this.renderRoot.querySelector(".tiles.paged");
    if (!page?.clientWidth) return;  // the menu is not in sight
    const kind = kindOf();
    if (kind !== this.kind) {  // another kind of device: its own arrangement
      clearTimeout(this.saving);
      this.saving = 0;
      Object.assign(this, { kind, layout: kept(kind), spots: keptSpots(kind), opened: "" });
      this.fetched();
    }
    const room = getComputedStyle(page);
    const [top, right, bottom, left] = [room.paddingTop, room.paddingRight, room.paddingBottom, room.paddingLeft].map(parseFloat);
    const fit = grid(page.clientWidth - left - right, page.clientHeight - top - bottom, cells());
    if (fit.columns !== this.fit?.columns || fit.rows !== this.fit?.rows) this.fit = fit;
  }

  // Turns to a page: the one before or after, or the one of this number.
  turn(page) {
    const { pager } = this;
    const to = Math.max(0, Math.min(page, pager.children.length - 1));
    pager.scrollTo({ left: to * pager.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  scrolled() {
    const at = Math.round(this.pager.scrollLeft / this.pager.clientWidth);
    if (at !== this.at) this.at = at;
  }

  // The arrow keys turn the pages while the menu is in sight and nothing else takes them.
  keyed(event) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const taken = event.composedPath().some((element) => element.matches?.("input, textarea, [contenteditable], ui-sheet, .opened, .menu-back"));
    if (!step || taken || !this.area.clientWidth || this.area.hidden || this.pages.length < 2) return;
    event.preventDefault();
    this.turn(this.at + step);
  }

  // A tile that is carried is at x (drag.js): resting at a side of the pages it turns the page, again and again.
  side(x) {
    const box = this.pager?.getBoundingClientRect();
    const toward = !box || x === null ? 0 : x < box.left + SIDE ? -1 : x > box.right - SIDE ? 1 : 0;
    if (toward === this.toward) return;
    this.toward = toward;
    clearTimeout(this.resting);
    for (const edge of this.renderRoot.querySelectorAll(".edge")) edge.classList.toggle("near", edge.dataset.toward === String(toward));
    const rest = () => {
      this.resting = setTimeout(() => {
        this.turn(this.at + this.toward);
        setTimeout(() => this.drag.again(), 380);  // what lies under the tile now is another page
        rest();
      }, TURN_MS);
    };
    if (toward) rest();
  }

  // A tile was let go: onto another one, or beside one (drag.js). What comes of it is kept by this browser. The
  // tiles glide to their new places, the one that was dragged from where it was let go.
  // A tile goes to the cell it is let go over, what stood there making room; beyond the last page it begins a new one.
  arrange(id, aim, where) {
    this.side(null);
    this.stood = places(this.renderRoot).set(id, where);  // where the tiles stand now: in the places they made room in
    this.previewed = true;
    const next = this.placed(id, aim);
    if (next) this.kept(next.layout, next.spots);
    this.requestUpdate();
    if ("page" in aim && !this.pages[aim.page]) this.updateComplete.then(() => this.turn(this.pages.length - 1));  // the new page stays in sight
  }

  // The cell of the page in sight that a carried picture with this top left corner is held over: the nearest one
  // it fits in with its size.
  spot(corner, id) {
    const sheet = this.renderRoot.querySelectorAll(".tiles.paged")[this.at];
    if (!sheet || !this.fit) return null;
    const { columns, rows } = this.fit;
    const { row, gapX, gapY } = cells();
    const room = getComputedStyle(sheet);
    const [top, left] = [parseFloat(room.paddingTop), parseFloat(room.paddingLeft)];
    const width = (sheet.clientWidth - left - parseFloat(room.paddingRight) - (columns - 1) * gapX) / columns;
    const box = sheet.getBoundingClientRect();
    const entry = arranged(this.layout, [...this.tiles.keys()], this.sizes).find((held) => idOf(held) === id) || id;
    const [wide, high] = cellsOf(entry, columns, rows);
    const within = (value, most) => Math.max(0, Math.min(most, Math.round(value)));
    return { page: this.at, column: within((corner.left - box.left - left) / (width + gapX), columns - wide),
      row: within((corner.top - box.top - top) / (row + gapY), rows - high) };
  }

  // The arrangement and the spots with the tile put where it aims: at the cell of a page it is held over, the
  // others making room; into a folder, which stands where the tile it was made on stood; or before or after a
  // tile of an open folder.
  placed(id, aim) {
    const now = arranged(this.layout, [...this.tiles.keys()], this.sizes);
    if ("page" in aim) return this.fit ? { layout: now, spots: put(now, this.placedNow, id, aim, this.fit.columns, this.fit.rows) } : null;
    if (!("into" in aim)) return { layout: moved(now, id, aim.beside, aim.after), spots: this.spots };
    const folder = `f-${Date.now().toString(36)}`;
    const layout = joined(now, id, aim.into, t("Folder"), folder);
    const spots = { ...this.placedNow };
    if (layout.some((entry) => idOf(entry) === folder)) spots[folder] = spots[aim.into];
    delete spots[id];
    return { layout, spots };
  }

  // While a tile is carried, the menu shows where it would go: the tiles move to the places they would take, the
  // one that is carried among them as a pane of glass as large as what it takes (its footprint). They move, they
  // are not drawn anew. A tile that would go into a folder leaves the others where they are; one taken out of an
  // open folder moves nothing.
  preview(from, aim) {
    if (aim && "into" in aim) return from.tile.classList.remove("footprint");  // the others stay where they made room, or the tile aimed at would slip away
    if (from?.slots) return this.inFolder(from, aim);
    const next = from && aim ? this.placed(from.id, aim) : null;
    if (!next || !this.fit) return this.unpreview(true);
    const { columns, rows } = this.fit;
    const { row, gapX, gapY } = cells();
    const sheets = [...this.renderRoot.querySelectorAll(".tiles.paged")];  // the spare page beyond the last one too
    const motion = matchMedia("(prefers-reduced-motion: reduce)").matches ? "" : "transform 260ms cubic-bezier(0.2, 0.9, 0.3, 1)";
    laid(next.layout, next.spots, columns, rows).forEach((page, number) => {
      const sheet = sheets[number];
      if (!sheet) return;
      const room = getComputedStyle(sheet);
      const [top, left] = [parseFloat(room.paddingTop), parseFloat(room.paddingLeft)];
      const width = (sheet.clientWidth - left - parseFloat(room.paddingRight) - (columns - 1) * gapX) / columns;
      for (const { entry, column, row: line } of page.entries) {
        const tile = this.renderRoot.querySelector(`.pager > .tiles > [data-id="${idOf(entry)}"]`);
        if (!tile) continue;
        const [x, y] = [sheet.offsetLeft + left + column * (width + gapX) - tile.offsetLeft, sheet.offsetTop + top + line * (row + gapY) - tile.offsetTop].map(Math.round);
        Object.assign(tile.style, { transition: motion, transform: x || y ? `translate(${x}px, ${y}px)` : "" });
        tile.classList.toggle("footprint", tile === from.tile);
      }
    });
  }

  // In an open folder: its tiles move to the places they would take, the carried one among them as its footprint.
  inFolder(from, aim) {
    if (!aim) return this.unpreview(true);
    const others = from.slots.map((one) => one.id).filter((id) => id !== from.id);
    const order = [...others];
    order.splice(others.indexOf(aim.beside) + (aim.after ? 1 : 0), 0, from.id);
    const motion = matchMedia("(prefers-reduced-motion: reduce)").matches ? "" : "transform 260ms cubic-bezier(0.2, 0.9, 0.3, 1)";
    from.slots.forEach(({ id, box }) => {
      const tile = this.renderRoot.querySelector(`.panel [data-id="${id}"]`);
      const to = from.slots[order.indexOf(id)].box;
      if (!tile) return;
      const [x, y] = [to.left - box.left, to.top - box.top].map(Math.round);
      Object.assign(tile.style, { transition: motion, transform: x || y ? `translate(${x}px, ${y}px)` : "" });
      tile.classList.toggle("footprint", id === from.id);
    });
  }

  // A tile carried out of the open folder leaves it: the folder closes, and the tile stands at the end of the menu
  // till it is let go where it is carried to. Its tile on the pages, which goes on being carried.
  async leave(id) {
    const now = arranged(this.layout, [...this.tiles.keys()], this.sizes);
    vanish(this.renderRoot.querySelector(".opened"));
    this.opened = "";
    const folder = now.find((entry) => isFolder(entry) && entry.items.includes(id));
    const next = moved(now, id, null);
    const spot = folder && !next.some((entry) => idOf(entry) === folder.id) && this.placedNow[folder.id];
    // a folder of two is given up: the tile left in it stands where the folder stood
    this.kept(next, spot ? { ...this.placedNow, [folder.items.find((one) => one !== id)]: spot } : this.spots);
    await this.updateComplete;
    return this.renderRoot.querySelector(`.pager > .tiles > [data-id="${id}"]`);
  }

  unpreview(smooth) {
    const motion = smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "transform 260ms cubic-bezier(0.2, 0.9, 0.3, 1)" : "";
    for (const tile of this.renderRoot.querySelectorAll(".pager > .tiles > [data-id], .panel [data-id]")) {
      Object.assign(tile.style, { transition: motion, transform: "" });
      tile.classList.remove("footprint");
    }
  }

  kept(layout, spots = this.spots) {
    this.layout = layout;
    keep(layout, this.kind);
    if (spots !== this.spots) keepSpots(this.spots = spots, this.kind);
    this.save();
    if (this.opened && !layout.some((entry) => idOf(entry) === this.opened)) {  // the open folder is given up
      vanish(this.renderRoot.querySelector(".opened"));
      this.opened = "";
    }
  }

  name(folder, name) {
    this.kept(renamed(arranged(this.layout, [...this.tiles.keys()], this.sizes), folder, name));
  }

  // Where the tile of a folder stands in the menu, for the folder to open out of it and close into it.
  tileOf(folder) {
    return this.renderRoot.querySelector(`.pager > .tiles > [data-id="${folder}"] .tile-icon`)?.getBoundingClientRect();
  }

  // Opens the folder, or with "" closes the one that is open.
  async unfold(folder) {
    if (this.drag.done) return;
    if (!folder) await fold(this.renderRoot.querySelector(".panel"), this.tileOf(this.opened));
    this.opened = folder;
  }

  firstUpdated() {
    this.measure();
    this.updateComplete.then(() => arrive(this.renderRoot));
  }

  updated(changed) {
    if (this.previewed) this.unpreview(false);  // drawn anew where they made room: the tiles stand there now
    this.previewed = false;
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
    const open = (tile, event) => this.renderRoot.querySelector("efex-app-actions").open(app, tile, event);
    return { stop: () => clearTimeout(timer), contextmenu: (event) => open(event.currentTarget, event),
      pointerdown: (event) => {
        held = false;
        const tile = event.currentTarget;
        if (event.pointerType !== "mouse") timer = setTimeout(() => { held = true; open(tile); }, HOLD_MS);
      },
      click: (event) => { if (held) held = false; else if (!this.drag.done) this.start(event.currentTarget, target); } };
  }

  // own: a tile of the workspace itself. An app's tile has a menu besides: clone, name and purpose, remove.
  tile(id, { app, target, title, badge, own }, area = "") {
    const on = own ? { click: (event) => { if (!this.drag.done) this.start(event.currentTarget, target); } } : this.menuOf(app, target);
    return html`<li data-id=${id} style=${area}><a class="tile" draggable="false" role="link" tabindex="0" title=${app.purpose || nothing} aria-haspopup=${own ? nothing : "menu"} @click=${on.click} @keydown=${entered}
      @contextmenu=${on.contextmenu} @pointerdown=${on.pointerdown} @pointerup=${on.stop} @pointermove=${on.stop} @pointercancel=${on.stop}>
      <span class="tile-icon">${appIcon(app)}${badge ? html`<i class="badge" aria-label=${`${badge} ${t("open")}`}>${badge}</i>` : nothing}</span>
      <span class="tile-name">${title}</span></a></li>`;
  }

  get empty() {
    const { data } = this;
    if (data.initialized && data.setup) {
      return html`<div class="hint"><strong>${t("Set up your workspace")}</strong><span>${t("Check the assistant and tell it about your business. It takes a few minutes.")}</span>
        <ui-button kind="filled" @click=${() => this.host.go("_setup")}>${t("Go on")}</ui-button></div>`;
    }
    if (data.initialized && data.apps.length) return nothing;
    return data.initialized
      ? html`<div class="hint">${this.admin ? html`<strong>${t("No app yet")}</strong><span>${t("Take one from the Skill Store, or add your own under Settings, Apps: a ZIP or a Git repository.")}</span>
          <ui-button kind="filled" @click=${() => this.host.go(STORE.name)}>${t("Open the Skill Store")}</ui-button>` : t("No app yet. An administrator adds one.")}</div>`
      : html`<p class="hint">${t("This folder is no workspace yet.")}<code>${data.root}</code>
          <ui-button kind="filled" @click=${() => this.act("init")}>${t("Create workspace")}</ui-button></p>`;
  }

  render() {
    const { drag, tiles, widgets } = this;
    const layout = arranged(this.layout, [...tiles.keys()], this.sizes);
    const opened = layout.find((entry) => isFolder(entry) && entry.id === this.opened);
    const { row } = cells();
    const { columns, rows } = this.fit || { columns: 4, rows: 99 };  // till the menu is measured: one long page
    this.pages = laid(layout, this.spots, columns, rows);
    const at = Math.min(this.at, this.pages.length - 1);
    const shown = ({ entry, column, row: top, wide, high }) => {
      const area = `grid-area: ${top + 1} / ${column + 1} / span ${high} / span ${wide}`;
      return isWidget(entry) ? this.widget(entry, widgets.get(entry.widget), area) : isFolder(entry) ? folderTile(this, entry, tiles, area) : this.tile(entry, tiles.get(entry), area);
    };
    const page = (entries, number, spare = false) => html`<ul class="tiles paged ${spare ? "spare" : ""}" data-page=${number}
      style="grid-template-columns: repeat(${columns}, minmax(0, 1fr)); grid-template-rows: repeat(${this.fit ? rows : 1}, ${row}px)"
      aria-label=${`${t("Page")} ${number + 1}`}>${entries.map(shown)}</ul>`;
    const dots = this.pages.length > 1 ? html`<div class="dots">${this.pages.map((_, number) => html`<button class=${number === at ? "here" : ""}
      aria-label=${`${t("Page")} ${number + 1}`} aria-current=${number === at ? "page" : nothing} @click=${() => this.turn(number)}></button>`)}</div>` : nothing;
    return html`<div class="menu" @pointerdown=${(event) => drag.down(event)} @pointermove=${(event) => drag.move(event)} @pointerup=${() => drag.up()} @pointercancel=${() => drag.end()}
        @touchmove=${this.staying}>
        <div class="pages">
          <div class="pager" @scroll=${() => this.scrolled()}>${this.pages.map((one, number) => page(one.entries, number))}${page([], this.pages.length, true)}</div>
          ${at > 0 ? html`<i class="edge" data-toward="-1" aria-hidden="true">${icon("back")}</i>` : nothing}
          <i class="edge" data-toward="1" aria-hidden="true">${icon("chevron")}</i>
        </div>
        <div class="foot"><button class="search" aria-keyshortcuts="Meta+K Control+K" @click=${search}>${icon("search")}${t("Search")}</button>${dots}</div>
        ${opened ? folderOpened(this, opened, tiles) : nothing}
      </div>${this.empty === nothing && !this.note ? nothing : html`<div class="said">${this.empty}${this.note}</div>`}
      <efex-app-actions .run=${this.run}></efex-app-actions>
      <efex-widget-menu .catalog=${widgets} .server=${this.host.server} .chose=${(asked) => this.chose(asked)}></efex-widget-menu>`;
  }
}

if (!customElements.get("efex-home")) customElements.define("efex-home", EfexHome);
