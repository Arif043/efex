// The workspace: two views, the app menu and the chat with the workspace's agent, and a dock that
// switches between them. An app opened from the menu fills the screen above the dock.
//
// It is one element, <aios-app>, written with Lit; its pages are templates that draw what the element
// holds. mount(target, host) is what a page calls: its own (standalone.js), or a larger workspace
// that takes this one in as an app.
import "../kit/chat.js";
import { watch } from "../kit/changes.js";
import { LitElement, html, nothing } from "../kit/vendor/lit.js";
import { Api } from "./api.js";
import { Slots } from "./apps.js";
import { automationSheet } from "./automation.js";
import { AGENT, away, dock, dockMode, mark, startable } from "./dock.js";
import { dress } from "./look.js";
import { people } from "./accounts.js";
import { browse, files, fileSheet } from "./files.js";
import { FILES, home, INBOX, NOTES, SETTINGS, USERS } from "./home.js";
import { inbox } from "./inbox.js";
import { settings } from "./settings.js";
import { slide } from "./slide.js";
import { dockStyles } from "./styles-dock.js";
import { tokens } from "../ui/all.js";
import { wallStyles } from "./styles-wall.js";
import { styles } from "./styles.js";
import { users } from "./users.js";
import { appSheet, tileMenu } from "./tile-menu.js";
import { menuStyles } from "./styles-menu.js";
import { language, t } from "./texts.js";

const STATE = { state: true };
// The chat takes its look from the variables of the workspace, so it follows light and dark with it.
const TOKENS = { panel: "var(--panel)", sunk: "var(--sunk)", ink: "var(--ink)", muted: "var(--muted)", line: "var(--line)",
  accent: "var(--accent)", accentSoft: "var(--accent-soft)", fill: "var(--fill)", fillInk: "var(--accent-ink)",
  warnSoft: "var(--warn-soft)", bad: "var(--bad)", badSoft: "var(--bad-soft)", material: "var(--material)", shadow: "var(--shadow)", radius: "var(--radius)" };
// "… aios.py --root … ask crm "task"" in a step of the agent: the app and the task it was handed.
const HANDED = /\bask\s+([a-z][a-z0-9-]*)\s+["']?(.*?)["']?$/s;
const worded = (step) => { const handed = step.match(HANDED); return handed ? `→ ${handed[1]}: ${handed[2]}` : step; };

export class AiosApp extends LitElement {
  static styles = [tokens, styles, dockStyles, wallStyles, menuStyles];
  static properties = { host: { attribute: false }, data: STATE, desk: STATE, open: STATE, path: STATE, problem: STATE, sheet: STATE, sheetEvent: STATE,
    running: STATE, launched: STATE, people: STATE, notice: STATE, shelf: STATE, doc: STATE, dockMode: STATE, menu: STATE, edit: STATE };

  constructor() {
    super();
    Object.assign(this, { data: null, desk: null, open: {}, path: "", problem: "", sheet: false, sheetEvent: "", origin: null, running: [], launched: "", people: null, notice: "", shelf: null, doc: null, dockMode: dockMode(), menu: null, edit: null });
  }

  connectedCallback() {
    super.connectedCallback();
    this.api = new Api(this.host.base);
    this.slots = new Slots(this.host);
    dress(this);
    this.path = this.host.path();
    this.host.onPath(() => { this.path = this.host.path(); });
    this.load().catch((error) => { this.problem = error.message; });
    this.unwatch = watch(null, () => this.look());  // the host says when an app or the inbox has something new
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.unwatch?.();
  }

  async load() {
    const data = await this.api.get("apps");
    // An app's picture lies with the app: its address is the app's own, below the workspace's.
    const pictured = (app) => ({ ...app, picture: app.image ? `${this.host.base}${app.base}${app.image}` : "" });
    this.data = { ...data, apps: data.apps.map(pictured) };
    await this.look();
  }

  // What waits, what ran and what every app's check reports. Asked when the host says something changed;
  // only what changed is drawn.
  async look() {
    if (!this.data?.initialized) return;
    const [desk, check] = await Promise.all([this.api.get("inbox").catch(() => null), this.api.get("check").catch(() => ({ apps: [] }))]);
    if (desk) this.desk = desk;
    this.open = { ...Object.fromEntries(check.apps.map((app) => [app.name, app.open])), [NOTES.name]: (check.knowledge || []).length };
  }

  // A command of the workspace. Resolves to true if it ran; what went wrong is shown.
  async run(command, positional = [], options = {}) {
    this.problem = "";
    return this.api.run(command, positional, options).then(() => this.load()).then(() => true, (error) => { this.problem = error.message; return false; });
  }

  // Who is signed in and, for an administrator, the accounts. Asked when the app Users is opened.
  async meet() {
    this.people = await people().catch((error) => { this.problem = error.message; return this.people; });
  }

  // A change to the accounts. Resolves to true if it was made; said: what to tell the user then.
  async manage(work, said = "") {
    Object.assign(this, { problem: "", notice: "" });
    const done = await work.then(() => true, (error) => { this.problem = error.message; return false; });
    await this.meet();
    this.notice = done ? said : "";
    return done;
  }

  get place() {
    return this.path.split("/")[0];
  }

  // What fills the stage: an app of the workspace, or its knowledge base, which is mounted like one.
  get app() {
    if (this.place === NOTES.name) return this.data?.initialized ? NOTES : undefined;
    return this.data?.apps.find((app) => app.name === this.place);
  }

  // Remembers the tile that was tapped: the page grows from there, as an app does on a phone.
  from(tile) {
    const box = tile.querySelector(".app-icon").getBoundingClientRect();
    this.origin = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }

  grow() {
    const page = this.renderRoot.querySelector(".page:not([hidden]):not(.home):not(.agent)");
    if (!page || !this.origin) return;
    const frame = this.renderRoot.querySelector(".screen").getBoundingClientRect();
    page.style.transformOrigin = `${this.origin.x - frame.left}px ${this.origin.y - frame.top}px`;
    page.classList.remove("opening");
    void page.offsetWidth;  // lets the animation start again
    page.classList.add("opening");
    this.origin = null;
  }

  // The address changed. A place opened from its tile grows from there; every other switch slides.
  async arrived(stage, before) {
    if (this.app && stage) await this.slots.show(stage, this.app);
    if (this.origin || before === undefined) return this.grow();
    const [was, now] = [before.split("/")[0], this.place];
    const order = ["", AGENT, ...this.running];
    const apps = this.surface(was, true) && this.surface(now, true);  // from app to app only the apps move, the stage stays
    slide(this.surface(was, apps), this.surface(now, apps), Math.max(0, order.indexOf(now)) > Math.max(0, order.indexOf(was)),
      () => this.surface(this.place, apps));
  }

  // What shows a place: one of the workspace's own pages, or for an app its slot (inside) or the stage that holds it.
  surface(place, inside = false) {
    const slot = this.slots.mounted.get(place)?.element;
    if (slot || inside) return inside ? slot : this.renderRoot.querySelector(".stage");
    const own = { [AGENT]: ".agent", [INBOX.name]: ".inbox", [USERS.name]: ".users", [FILES.name]: ".files", [SETTINGS.name]: ".settings:not(.users):not(.files)" };
    return this.renderRoot.querySelector(`.page${own[place] || ".home"}`);
  }

  // An app that is opened joins the dock and stays there. The one that was just started is remembered
  // for a moment, so its icon can bounce.
  willUpdate() {
    const name = this.place;
    if (!this.data || this.running.includes(name) || !startable(this).some((app) => app.name === name)) return;
    this.running = [...this.running, name];
    this.launched = name;
    setTimeout(() => { this.launched = ""; }, 900);
  }

  firstUpdated() {
    new ResizeObserver(() => mark(this.renderRoot)).observe(this.renderRoot.querySelector(".glass"));  // ends with the element
  }

  updated(changed) {
    mark(this.renderRoot);
    const stage = this.renderRoot.querySelector(".stage");
    if (changed.has("path")) this.arrived(stage, changed.get("path"));
    else if (this.app && stage && changed.has("data")) this.slots.show(stage, this.app);  // the first look: now the apps are known
    if (changed.has("path") && this.place === USERS.name) this.meet();
    if ((changed.has("path") || changed.has("data")) && this.place === FILES.name) browse(this);
  }

  render() {
    const at = this.app ? "stage" : this.place === AGENT ? "agent" : this.place === INBOX.name && this.desk ? "inbox" : this.place === SETTINGS.name && this.desk ? "settings" : this.place === USERS.name ? "users" : this.place === FILES.name && this.data ? "files" : "home";
    const note = this.problem && !this.sheet && !this.edit ? html`<ui-note kind="bad">${this.problem}</ui-note>` : nothing;
    return html`<div class="aios ${away(this, at !== "home" && at !== "agent") ? "away" : ""} at-${at}" lang=${language}>
      <div class="wall" aria-hidden="true"><i></i></div><main class="screen">
        <section class="page home" ?hidden=${at !== "home"}>${this.data ? home(this) : nothing}${at === "home" ? note : nothing}</section>
        <section class="page agent" ?hidden=${at !== "agent"}>
          <agent-chat wide .base=${this.host.base} .tokens=${TOKENS} .tool=${worded} @done=${() => this.look()}
            .welcome=${{ title: t("What should happen?"), text: t("The agent of this workspace knows every app and hands the work to them.") }}
            .placeholder=${t("Message, e.g. a task for one of the apps")}></agent-chat></section>
        <section class="page inbox" ?hidden=${at !== "inbox"}>${at === "inbox" ? [inbox(this), note] : nothing}</section>
        <section class="page settings" ?hidden=${at !== "settings"}>${at === "settings" ? [settings(this), note] : nothing}</section>
        <section class="page settings users" ?hidden=${at !== "users"}>${at === "users" ? [users(this), note] : nothing}</section>
        <section class="page settings files" ?hidden=${at !== "files"}>${at === "files" ? [files(this), note] : nothing}</section>
        <div class="page stage" ?hidden=${at !== "stage"}></div>
      </main>
      ${dock(this)}${this.desk ? automationSheet(this) : nothing}${fileSheet(this)}${tileMenu(this)}${appSheet(this)}
    </div>`;
  }
}

if (!customElements.get("aios-app")) customElements.define("aios-app", AiosApp);

// target: an element or a shadow root. host: where the workspace is served, the key, and its part of the address.
export function mount(target, host) {
  target.replaceChildren(Object.assign(document.createElement("aios-app"), { host }));
}
