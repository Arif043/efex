// The app "Skill Store": the apps efex offers, as a phone's store shows them. It opens on "Discover": one app large
// on its colour, and under it every app there is, side by side, whatever it is for. "Categories" lists them by
// what they are for. Words in the search field narrow both. Everybody sees what there is and opens what is
// here; an administrator takes an app in. As with an app from a ZIP file (install.js) nothing is added before it
// was looked at: a press on "Get" reads what the app brings, a sheet shows it, and only "Add" takes it in. An
// entry the catalog announces without a source says "Soon". It is the element <efex-store>, which asks the
// workspace for the catalog whenever it comes into sight and when the apps of the workspace change.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { Accounts } from "./accounts.js";
import { Api } from "./api.js";
import { appIcon } from "./icons.js";
import { brought } from "./install.js";
import { Page, say } from "./page.js";
import { iconStyles, pageStyles } from "./styles-page.js";
import { language, t } from "./texts.js";

// A title or a description of the catalog: a text, or one per language.
const spoken = (text) => (typeof text === "object" && text !== null ? text[language] || text.en || "" : String(text || ""));

const VIEWS = [["home", "Discover"], ["categories", "Categories"]];
const own = css`
  :host { container: store / inline-size; }
  .top { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
  .top ui-input { flex: 1 1 200px; }
  h2 { margin: 6px 0 -6px; padding: 0 4px; font-size: 1.35rem; font-weight: 700; letter-spacing: -0.01em; }
  /* The app the store opens on: large, on its own colour, as the card of the day in a phone's store. */
  .hero { position: relative; display: grid; gap: 6px; align-content: end; min-height: 250px; padding: 22px; border-radius: 22px; overflow: hidden; color: #fff;
    background: linear-gradient(160deg, color-mix(in srgb, var(--tint) 78%, #fff) 0%, var(--tint) 45%, color-mix(in srgb, var(--tint) 62%, #000) 100%);
    box-shadow: 0 10px 30px color-mix(in srgb, var(--tint) 30%, transparent); }
  .hero::before { content: ""; position: absolute; inset: 0; background: radial-gradient(120% 80% at 85% 0%, rgb(255 255 255 / 0.32), transparent 60%); pointer-events: none; }
  .hero > * { position: relative; }
  .hero .mark { position: absolute; top: 20px; right: 20px; }
  .hero .mark .app-icon:not(.small) { width: 76px; box-shadow: 0 10px 24px rgb(0 0 0 / 0.22), inset 0 0.5px 0 rgb(255 255 255 / 0.5); background: rgb(255 255 255 / 0.2) !important; }
  .hero .over { font-size: 0.78rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.82; }
  .hero h3 { margin: 0; font-size: 1.9rem; font-weight: 700; letter-spacing: -0.02em; line-height: 1.1; }
  .hero p { max-width: 46ch; opacity: 0.92; line-height: 1.35; }
  .hero .act { display: flex; align-items: center; gap: 10px; margin-top: 10px; }
  .hero ui-button { --ui-fill: #fff; --ui-on-accent: var(--tint); --ui-raised: rgb(255 255 255 / 0.24); --ui-lift: none; color: #fff; }
  .hero ui-tag { background: rgb(255 255 255 / 0.22); color: #fff; }
  /* Every app: its picture, its name and a line or two, and what can be done with it, two side by side where there is room. */
  .apps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr; column-gap: 28px; }
  @container store (min-width: 600px) { .apps { grid-template-columns: 1fr 1fr; } }
  .apps li { display: flex; align-items: center; gap: 12px; padding: 12px 4px; min-width: 0; border-bottom: 0.5px solid var(--ui-line, rgb(128 128 128 / 0.25)); }
  .apps .app-icon:not(.small) { width: 58px; flex-shrink: 0; font-size: 1.5rem; }
  .apps .what { flex: 1; min-width: 0; display: grid; gap: 2px; }
  .apps b { font-weight: 600; overflow-wrap: anywhere; }
  .apps small { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; line-height: 1.3; }
  .pill { --ui-radius: 999px; flex-shrink: 0; }`;

export class EfexStore extends Page {
  // view: "home", every app side by side, or "categories". active: the page is shown. apps: the apps of the workspace, for their pictures. held: the catalog. words: what
  // is searched for. taking: the entry that is looked at and what it brings. busy: the name of the entry in work.
  static properties = { ...Page.properties, active: { type: Boolean }, apps: { attribute: false }, held: { state: true }, admin: { state: true },
    words: { state: true }, view: { state: true }, taking: { state: true }, busy: { state: true } };
  static styles = [pageStyles, iconStyles, own];

  constructor() {
    super();
    Object.assign(this, { apps: [], held: null, admin: false, words: "", view: "home", taking: null, busy: "" });
  }

  connectedCallback() {
    super.connectedCallback();
    this.api = new Api(this.host.base, this.host.server);
    new Accounts(this.host.server).myself().then((me) => { this.admin = Boolean(me.admin); }, () => {});  // only an administrator takes apps in
  }

  updated(changed) {
    if (this.active && (changed.has("active") || changed.has("apps"))) this.look();
  }

  async look() {
    this.held = await this.api.get("store").catch((error) => { this.problem = error.message; return this.held; });
  }

  // A step of taking an app in, on the entry of this name. Resolves to what the workspace said, or null with the problem kept.
  async step(path, name) {
    this.problem = "";
    this.busy = name;
    try {
      return await this.api.call(`store/${path}`, { name });
    } catch (error) {
      this.problem = t(error.message.replace(/^Error: /, ""));  // the workspace says some of them in words the page knows
      return null;
    } finally {
      this.busy = "";
    }
  }

  async see(entry) {
    const seen = await this.step("look", entry.name);
    if (seen) this.taking = { entry, seen };
  }

  async take() {
    const done = await this.step("add", this.taking.entry.name);
    if (!done) return;
    this.taking = null;
    say(this, "installed", done);  // the workspace reads its apps again, and with them this page its catalog
  }

  // The entry as its tile draws it: the app's own picture once it is here, else what the catalog says of it.
  drawn(entry) {
    return this.apps.find((app) => app.name === entry.installed[0])
      || { name: entry.name, title: spoken(entry.title), icon: entry.icon, colour: entry.colour || undefined };
  }

  // What can be done with an entry: open it, look at it to take it in, or wait for it.
  action(entry) {
    if (entry.installed.length) return html`<ui-button class="pill" @click=${() => this.host.go(`${entry.installed[0]}/`)}>${t("Open")}</ui-button>`;
    if (!entry.available) return html`<ui-tag>${t("Soon")}</ui-tag>`;
    if (!this.admin) return nothing;
    return html`<ui-button class="pill" kind="filled" ?disabled=${Boolean(this.busy)} @click=${() => this.see(entry)}>${t(this.busy === entry.name ? "Looking …" : "Get")}</ui-button>`;
  }

  row(entry) {
    return html`<ui-row label=${spoken(entry.title)} detail=${spoken(entry.description)}><span slot="lead">${appIcon(this.drawn(entry), "small")}</span>${this.action(entry)}</ui-row>`;
  }

  // The entries the words fit, in the order of the catalog.
  get found() {
    const words = this.words.trim().toLowerCase();
    return this.held.apps.filter((entry) => !words
      || [entry.name, spoken(entry.title), spoken(entry.description), t(entry.category)].some((text) => text.toLowerCase().includes(words)));
  }

  // The app the store opens on: the first that can be taken and is not here yet, else the first there is.
  hero(entry) {
    return html`<article class="hero" style="--tint: ${entry.colour || "#0a84ff"}"><span class="mark">${appIcon(this.drawn(entry))}</span>
      <span class="over">${t("Featured")}</span><h3>${spoken(entry.title)}</h3><p>${spoken(entry.description)}</p>
      <div class="act">${this.action(entry)}</div></article>`;
  }

  // Every app side by side, whatever it is for. While words are searched for, only what they fit.
  get home() {
    const { found } = this;
    if (!found.length) return html`<ui-group><ui-row label=${t("Nothing found.")}></ui-row></ui-group>`;
    const first = this.words.trim() ? null : found.find((entry) => entry.available && !entry.installed.length) || found[0];
    return html`${first ? this.hero(first) : nothing}<h2>${t(this.words.trim() ? "Results" : "All apps")}</h2>
      <ul class="apps">${found.map((entry) => html`<li>${appIcon(this.drawn(entry))}<div class="what"><b>${spoken(entry.title)}</b><small>${spoken(entry.description)}</small></div>${this.action(entry)}</li>`)}</ul>`;
  }

  // The same entries in the groups of the catalog, in its order.
  get groups() {
    const found = new Map();
    for (const entry of this.found) found.set(entry.category, [...(found.get(entry.category) || []), entry]);
    if (!found.size) return html`<ui-group><ui-row label=${t("Nothing found.")}></ui-row></ui-group>`;
    return [...found].map(([category, entries]) => html`<ui-group heading=${t(category) || nothing}>${entries.map((entry) => this.row(entry))}</ui-group>`);
  }

  get sheet() {
    const { entry, seen } = this.taking;
    const close = () => { this.taking = null; this.problem = ""; };
    const working = this.busy === entry.name;
    return html`<ui-sheet open heading=${spoken(entry.title)} @close=${close}>${this.note}
      <ui-group><ui-row wide label=${spoken(entry.description) || seen.description}></ui-row></ui-group>${brought(seen)}
      <ui-button slot="start" @click=${close}>${t("Cancel")}</ui-button>
      <ui-button slot="end" kind="filled" ?disabled=${working} @click=${() => this.take()}>${t(working ? "Adding …" : "Add")}</ui-button></ui-sheet>`;
  }

  render() {
    if (!this.held) return html`<h1>Skill Store</h1>${this.note}`;
    const find = (event) => { this.words = event.currentTarget.value; };
    const views = VIEWS.map(([value, text]) => [value, t(text)]);
    return html`<h1>Skill Store</h1>
      <div class="top"><ui-segmented label=${t("Views")} .options=${views} .value=${this.view} @change=${(event) => { this.view = event.currentTarget.value; }}></ui-segmented>
        <ui-input type="search" label=${t("Search apps")} placeholder=${t("Search apps")} .value=${this.words} @input=${find}></ui-input></div>
      ${this.taking ? nothing : this.note}${this.view === "home" ? this.home : this.groups}
      ${this.admin ? nothing : html`<p class="foot">${t("An administrator adds and updates apps.")}</p>`}
      ${this.taking ? this.sheet : nothing}`;
  }
}

if (!customElements.get("efex-store")) customElements.define("efex-store", EfexStore);
