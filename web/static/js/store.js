// The app "Skillstore": the apps efex offers, by what they are for. Everybody sees what there is and opens what is
// here; an administrator takes an app in. As with an app from a ZIP file (install.js) nothing is added before it
// was looked at: a press on "Get" reads what the app brings, a sheet shows it, and only "Add" takes it in. An
// entry the catalog announces without a source says "Soon". It is the element <efex-store>, which asks the
// workspace for the catalog whenever it comes into sight and when the apps of the workspace change.
import { html, nothing } from "../kit/vendor/lit.js";
import { Accounts } from "./accounts.js";
import { Api } from "./api.js";
import { appIcon } from "./icons.js";
import { brought } from "./install.js";
import { Page, say } from "./page.js";
import { iconStyles, pageStyles } from "./styles-page.js";
import { language, t } from "./texts.js";

// A title or a description of the catalog: a text, or one per language.
const spoken = (text) => (typeof text === "object" && text !== null ? text[language] || text.en || "" : String(text || ""));

export class EfexStore extends Page {
  // active: the page is shown. apps: the apps of the workspace, for their pictures. held: the catalog. words: what
  // is searched for. taking: the entry that is looked at and what it brings. busy: the name of the entry in work.
  static properties = { ...Page.properties, active: { type: Boolean }, apps: { attribute: false }, held: { state: true }, admin: { state: true },
    words: { state: true }, taking: { state: true }, busy: { state: true } };
  static styles = [pageStyles, iconStyles];

  constructor() {
    super();
    Object.assign(this, { apps: [], held: null, admin: false, words: "", taking: null, busy: "" });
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
      this.problem = error.message.replace(/^Error: /, "");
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

  // The entry as a row: its picture once it is here, and what can be done with it.
  row(entry) {
    const here = this.apps.find((app) => app.name === entry.installed[0]);
    const shown = here || { name: entry.name, title: spoken(entry.title), icon: entry.icon, colour: entry.colour || undefined };
    const trail = entry.installed.length ? html`<ui-button @click=${() => this.host.go(`${entry.installed[0]}/`)}>${t("Open")}</ui-button>`
      : !entry.available ? html`<ui-tag>${t("Soon")}</ui-tag>`
      : this.admin ? html`<ui-button kind="filled" ?disabled=${Boolean(this.busy)} @click=${() => this.see(entry)}>${t(this.busy === entry.name ? "Looking …" : "Get")}</ui-button>` : nothing;
    return html`<ui-row label=${spoken(entry.title)} detail=${spoken(entry.description)}><span slot="lead">${appIcon(shown, "small")}</span>${trail}</ui-row>`;
  }

  // The entries the words fit, in the groups of the catalog, in its order.
  get groups() {
    const words = this.words.trim().toLowerCase();
    const fits = (entry) => !words || [entry.name, spoken(entry.title), spoken(entry.description), t(entry.category)].some((text) => text.toLowerCase().includes(words));
    const found = new Map();
    for (const entry of this.held.apps.filter(fits)) found.set(entry.category, [...(found.get(entry.category) || []), entry]);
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
    if (!this.held) return html`<h1>Skillstore</h1>${this.note}`;
    const find = (event) => { this.words = event.currentTarget.value; };
    return html`<h1>Skillstore</h1><p class="foot">${t("Apps for your workspace, made by efex. Each brings its own pages and its own agent.")}</p>
      <ui-input type="search" label=${t("Search apps")} placeholder=${t("Search apps")} .value=${this.words} @input=${find}></ui-input>
      ${this.taking ? nothing : this.note}${this.groups}
      ${this.admin ? nothing : html`<p class="foot">${t("An administrator adds and updates apps.")}</p>`}
      ${this.taking ? this.sheet : nothing}`;
  }
}

if (!customElements.get("efex-store")) customElements.define("efex-store", EfexStore);
