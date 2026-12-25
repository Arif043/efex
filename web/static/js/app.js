// The workspace: two views, the app menu and the chat with the workspace's agent, and a dock that
// switches between them. An app opened from the menu fills the screen above the dock.
//
// It is one element, <efex-app>, written with Lit. It holds what every page needs: the root and its apps,
// what waits, where the user is. Each page is an element of its own and keeps what only it needs
// (page.js). mount(target, host) is what a page calls: its own (standalone.js), or a larger workspace
// that takes this one in as an app.
import "../kit/chat.js";
import { browser } from "../kit/server.js";
import { LitElement, html, nothing } from "../kit/vendor/lit.js";
import { Api } from "./api.js";
import { Slots } from "./apps.js";
import "./automations.js";
import "./backups.js";
import "./call.js";
import { TOKENS, worded } from "./chat-look.js";
import { AGENT, away, dock, dockMode, keptDock, mark, startable } from "./dock.js";
import "./files.js";
import { AUTOMATIONS, BACKUPS, FILES, INBOX, MONITOR, NOTES, RECORD, SETTINGS, STORE, USERS, VAULT } from "./home.js";
import { rise } from "./home-motion.js";
import "./inbox.js";
import { ownMenu } from "./lead.js";
import { lens } from "./lens.js";
import { Look } from "./look.js";
import "./monitor.js";
import "./record.js";
import "./settings.js";
import "./store.js";
import { SETUP } from "./setup.js";
import { smooth } from "./smooth.js";
import { grown, slide, under } from "./slide.js";
import { dockStyles } from "./styles-dock.js";
import { iconStyles } from "./styles-page.js";
import { tokens } from "../ui/all.js";
import { taken } from "../ui/spotlight.js";
import { wallPicture, wallStyles } from "./styles-wall.js";
import { styles } from "./styles.js";
import "./users.js";
import "./vault.js";
import { language, t } from "./texts.js";
import { spokenIn } from "./titles.js";

smooth();  // the wheel glides everywhere in the workspace, its apps too (smooth.js)

const STATE = { state: true };
// The pages of the workspace itself, by their place in the address: the class of the section that shows each.
const OWN = { [AGENT]: "agent", [INBOX.name]: "inbox", [AUTOMATIONS.name]: "automations", [USERS.name]: "users", [FILES.name]: "files", [STORE.name]: "store", [VAULT.name]: "vault", [BACKUPS.name]: "backups", [RECORD.name]: "record", [MONITOR.name]: "monitor", [SETTINGS.name]: "settings", [SETUP.name]: "setup" };

export class EfexApp extends LitElement {
  static styles = [tokens, styles, iconStyles, dockStyles, wallPicture, wallStyles];
  // data: the root and its apps. desk: what waits, automations, runs. open: name -> what an app's check reports.
  // worn: the look as it is worn (look.js sets it). running, launched: the apps in the dock.
  static properties = { host: { attribute: false }, data: STATE, desk: STATE, open: STATE, path: STATE, problem: STATE,
    running: STATE, launched: STATE, dockMode: STATE, worn: STATE };

  constructor() {
    super();
    Object.assign(this, { data: null, desk: null, open: {}, path: "", problem: "", origin: null, running: [], launched: "", dockMode: dockMode() });
    // A command of the workspace, handed to every page. It fails with the command's words; then nothing is read again.
    this.run = async (...given) => { await this.api.run(...given); await this.load(); };
  }

  connectedCallback() {
    super.connectedCallback();
    this.api = new Api(this.host.base, this.host.server);
    this.slots = new Slots(this.host);
    this.look = new Look(this);
    this.addEventListener("contextmenu", ownMenu);  // also for what an app shows inside: the event comes up through it
    this.path = this.host.path();
    this.host.onPath(() => { this.path = this.host.path(); });
    this.onAsk = (event) => { event.preventDefault(); this.tasked(); };
    window.addEventListener("ui-ask", this.onAsk);
    this.load().catch((error) => { this.problem = error.message; });
    this.unwatch = this.host.server.watch(null, () => this.glance());  // the host says when an app or the inbox has something new
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.unwatch?.();
    window.removeEventListener("ui-ask", this.onAsk);
  }

  async load() {
    const data = await this.api.get("apps");
    // An app's picture lies with the app: its address is the app's own, below the workspace's.
    // Its title may come per language (titles.js): every page of the workspace reads it as a text, in the reader's.
    const pictured = (app) => ({ ...app, title: spokenIn(app.title, language) || app.name, kind: spokenIn(app.kind, language),
      picture: app.image ? `${this.host.base}${app.base}${app.image}` : "" });
    this.data = { ...data, apps: data.apps.map(pictured) };
    await this.glance();
  }

  // What waits, what ran and what every app's check reports. Asked when the host says something changed;
  // only what changed is drawn. It is done once the inbox is there: every app's check runs a command of its
  // own and may take seconds, so its numbers follow without holding up whoever waits, e.g. a sheet that closes.
  // Opens a kept chat of the workspace's agent, e.g. the one a run was kept as.
  opened(chat) {
    this.renderRoot.querySelector("agent-chat").show(chat);
    this.host.go(AGENT);
  }

  async glance() {
    if (!this.data?.initialized) return;
    const asked = this.glanced = (this.glanced || 0) + 1;  // only the latest answer of the checks counts
    this.api.get("check").then((check) => {
      if (asked !== this.glanced) return;
      this.open = { ...Object.fromEntries(check.apps.map((app) => [app.name, app.count])), [NOTES.name]: (check.knowledge || []).length };
    }, () => {});
    const desk = await this.api.get("inbox").catch(() => null);
    if (desk) this.desk = desk;
  }

  get place() {
    return this.path.split("/")[0];
  }

  // What fills the stage: an app of the workspace, or its context, which is mounted like one.
  get app() {
    if (this.place === NOTES.name) return this.data?.initialized ? NOTES : undefined;
    return this.data?.apps.find((app) => app.name === this.place);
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

  // An address can name a chat, "_agent/<id>": it is opened, and the address is the agent's again, since the chat
  // may be changed in the page.
  taken() {
    const [place, chat] = this.path.split("/");
    if (place === AGENT && !chat) return this.tasked();
    if (place !== AGENT) return;
    this.renderRoot.querySelector("agent-chat").show(decodeURIComponent(chat));
    this.host.go(AGENT, { replace: true });
  }

  // The words Spotlight has for the agent begin a chat with them.
  tasked() {
    const words = taken();
    if (!words) return;
    this.host.go(AGENT);
    this.renderRoot.querySelector("agent-chat").ask(words);
  }

  // The address changed. A place opened from its tile grows from there; every other switch slides.
  async arrived(stage, before) {
    const page = this.origin && this.renderRoot.querySelector(".page:not([hidden]):not(.home):not(.agent)");
    if (page) under(this.renderRoot.querySelector(".page.home"), page, () => this.at === "home");
    if (this.app && stage) await this.slots.show(stage, this.app).finally(() => page && grown(page));
    if (page) grown(page);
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
    return this.renderRoot.querySelector(`.page.${OWN[place] || "home"}`);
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
    const glass = this.renderRoot.querySelector(".glass");
    new ResizeObserver(() => { mark(this.renderRoot); lens(this.renderRoot, glass); }).observe(glass);  // ends with the element
    // An app that joins the dock grows into its place: only then does the row know where its icon ends.
    glass.addEventListener("animationend", (event) => { if (event.animationName === "arrive") mark(this.renderRoot, true); });
    rise(this.renderRoot);
  }

  updated(changed) {
    mark(this.renderRoot);
    const stage = this.renderRoot.querySelector(".stage");
    if (changed.has("path")) this.taken();
    if (changed.has("path")) this.arrived(stage, changed.get("path"));
    else if (this.app && stage && changed.has("data")) this.slots.show(stage, this.app);  // the first look: now the apps are known
  }

  // The place that is shown: an app on the stage, one of the workspace's own pages once what it shows is known, else the app menu.
  get at() {
    const page = OWN[this.place];
    const needs = { inbox: this.desk, automations: this.desk, settings: this.desk, files: this.data, setup: this.data };  // what a page shows must be read first
    return this.app ? "stage" : page && (!(page in needs) || needs[page]) ? page : "home";
  }

  pages(at) {
    const { host, run, data, desk } = this;
    const left = (event) => { this.running = this.running.filter((name) => name !== event.detail); };
    return html`<section class="page home" ?hidden=${at !== "home"}>${data ? html`<efex-home .host=${host} .run=${run} .data=${data} .open=${this.open} waiting=${desk?.items.length || 0}
          @origin=${(event) => { this.origin = event.detail; }} @removed=${left}></efex-home>` : nothing}
        ${this.problem ? html`<ui-note kind="bad">${this.problem}</ui-note>` : nothing}</section>
      <section class="page agent" ?hidden=${at !== "agent"}>
        <agent-chat wide .base=${host.base} .server=${host.server} .tokens=${TOKENS} .tool=${worded} .named=${(name) => data?.apps.find((app) => app.name === name)?.title}
          .pictured=${(name) => data?.apps.find((app) => app.name === name)?.picture} @done=${() => (data?.setup ? this.load().catch(() => {}) : this.glance())}
          .welcome=${{ title: t("What should happen?"), text: t("The agent of this workspace knows every app and hands the work to them.") }}
          .placeholder=${t("Message, e.g. a task for one of the apps")}></agent-chat></section>
      <section class="page inbox" ?hidden=${at !== "inbox"}>${desk ? html`<efex-inbox .run=${run} .desk=${desk} @chat=${(event) => this.opened(event.detail)} @record=${() => host.go(RECORD.name)}></efex-inbox>` : nothing}</section>
      <section class="page automations" ?hidden=${at !== "automations"}>${desk ? html`<efex-automations .host=${host} .run=${run} .desk=${desk} .apps=${data?.apps || []} @chat=${(event) => this.opened(event.detail)}></efex-automations>` : nothing}</section>
      <section class="page settings" ?hidden=${at !== "settings"}>${desk ? html`<efex-settings .host=${host} .run=${run} .data=${data} .desk=${desk} .worn=${this.worn} .look=${this.look}
        .dockMode=${this.dockMode} @installed=${() => this.load().catch(() => {})} @dock=${(event) => { this.dockMode = keptDock(event.detail); }}></efex-settings>` : nothing}</section>
      <section class="page users" ?hidden=${at !== "users"}><efex-users .host=${host} ?active=${at === "users"}></efex-users></section>
      <section class="page store" ?hidden=${at !== "store"}><efex-store .host=${host} .apps=${data?.apps || []} ?active=${at === "store"} @installed=${() => this.load().catch(() => {})}></efex-store></section>
      <section class="page vault" ?hidden=${at !== "vault"}><efex-vault .host=${host} .run=${run} ?active=${at === "vault"}></efex-vault></section>
      <section class="page backups" ?hidden=${at !== "backups"}><efex-backups .host=${host} ?active=${at === "backups"}></efex-backups></section>
      <section class="page record" ?hidden=${at !== "record"}><efex-record .host=${host} .changed=${desk} ?active=${at === "record"}></efex-record></section>
      <section class="page monitor" ?hidden=${at !== "monitor"}><efex-monitor .host=${host} .apps=${data?.apps || []} .automations=${desk?.automations || []} .workspace=${data?.title || ""} ?active=${at === "monitor"}></efex-monitor></section>
      <section class="page files" ?hidden=${at !== "files"}>${data ? html`<efex-files .host=${host} .apps=${data.apps} .path=${this.path}></efex-files>` : nothing}</section>
      <section class="page setup" ?hidden=${at !== "setup"}>${data ? html`<efex-setup .host=${host} .run=${run} .data=${data} .path=${at === "setup" ? this.path : SETUP.name} ?active=${at === "setup"}
        @asked=${(event) => { host.go(AGENT, { replace: true }); this.renderRoot.querySelector("agent-chat").ask(event.detail); }}></efex-setup>` : nothing}</section>
      <div class="page stage" ?hidden=${at !== "stage"}></div>`;
  }

  render() {
    const { at } = this;
    return html`<div class="efex ${away(this, at !== "home" && at !== "agent") ? "away" : ""} at-${at}" lang=${language}>
      <div class="wall" aria-hidden="true"><i></i></div><main class="screen">${this.pages(at)}</main>${dock(this)}
    </div><efex-call .base=${this.host.base} .server=${this.host.server} voice=${this.desk?.voice || ""} .call=${this.desk?.call || null} .run=${this.run} @reply=${() => this.host.go(AGENT)}></efex-call>`;
  }
}

if (!customElements.get("efex-app")) customElements.define("efex-app", EfexApp);

// target: an element or a shadow root. host: where the workspace is served, the key, its part of the address, and
// the server it asks (kit/server.js; the browser's if none is given).
export function mount(target, host) {
  target.replaceChildren(Object.assign(document.createElement("efex-app"), { host: { server: browser, ...host } }));
}
