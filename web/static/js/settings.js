// The settings of the workspace, as grouped lists: its name, how it looks on this device, its apps, when the
// agent may call, whose voice it has, and which efex this is. An administrator adds an app there and updates one (install.js). It is
// the element <efex-settings>.
import { html, nothing } from "../kit/vendor/lit.js";
import { about } from "./about.js";
import { Accounts } from "./accounts.js";
import { Api } from "./api.js";
import { calling } from "./calling.js";
import "./install.js";
import { voicing } from "./voicing.js";
import { display } from "./display.js";
import { appIcon } from "./icons.js";
import { Page } from "./page.js";
import { iconStyles, pageStyles } from "./styles-page.js";
import { wallPicture } from "./styles-wall.js";
import { t } from "./texts.js";

// A group of rows and a row, from the design system (ui/group.js). foot: a text, or a template for a longer one.
const group = (title, rows, foot) => html`<ui-group heading=${t(title)} foot=${typeof foot === "string" ? foot : nothing}>${rows}
  ${foot && typeof foot !== "string" ? html`<p slot="foot" class="foot">${foot}</p>` : nothing}</ui-group>`;
const cell = (lead, title, detail, trail) => html`<ui-row label=${title} detail=${detail || nothing}>${lead === nothing ? nothing : html`<span slot="lead">${lead}</span>`}${trail}</ui-row>`;

export class EfexSettings extends Page {
  // data: the root and its apps. desk: when the agent may call and its voice. worn: the look that is worn, look:
  // who changes it (look.js). dockMode: how the dock behaves; another one is asked for with the event "dock".
  // about, updates: which efex this is, and what a search for a newer one came to (about.js).
  static properties = { ...Page.properties, data: { attribute: false }, desk: { attribute: false }, worn: { attribute: false },
    look: { attribute: false }, dockMode: {}, admin: { state: true }, about: { state: true }, updates: { state: true } };
  static styles = [pageStyles, iconStyles, wallPicture];

  connectedCallback() {
    super.connectedCallback();
    this.api = new Api(this.host.base, this.host.server);
    this.api.get("about").then((found) => { this.about = found; }, () => {});
    new Accounts(this.host.server).myself().then((me) => { this.admin = Boolean(me.admin); }, () => {});  // only an administrator takes apps in
  }

  installing(app = null) {
    this.renderRoot.querySelector("efex-install").start(app);
  }

  get workspace() {
    const save = (event) => this.act("rename", [], { title: event.currentTarget.closest("ui-row").querySelector("ui-input").value.trim() });
    const name = html`<ui-input class="long" label=${t("Name")} .value=${this.data.title} @enter=${save}></ui-input><ui-button @click=${save}>${t("Save")}</ui-button>`;
    return group("Workspace", [cell(nothing, t("Name"), "", name), cell(nothing, t("Folder"), this.data.root, nothing),
      html`<ui-row href=${this.host.link("_setup/business")} label=${t("Your business")} detail=${t("What every app and the assistant know about it")}></ui-row>`]);
  }

  // For an administrator first a new app, then every app with its folder and a new version of each.
  get apps() {
    const { apps } = this.data;
    const update = (app) => (this.admin ? html`<ui-button @click=${() => this.installing(app)}>${t("Update")}</ui-button>` : nothing);
    const rows = apps.length ? apps.map((app) => cell(appIcon(app, "small"), app.title, [app.purpose, app.folder].filter(Boolean).join(" · "), update(app)))
      : cell(nothing, t("No app yet."), "", nothing);
    const adding = this.admin ? html`<ui-row press label=${t("Add app …")} @click=${() => this.installing()}></ui-row>` : nothing;
    const foot = this.admin ? "From a ZIP file or a Git repository. Clones of one skill share it: an update reaches all of them." : "An administrator adds and updates apps.";
    return group("Apps", html`${adding}${rows}`, t(foot));
  }

  render() {
    return html`<h1>${t("Settings")}</h1>${this.workspace}${display(this)}${this.apps}${calling(this)}${voicing(this)}${about(this)}${this.note}
      <efex-install base=${this.host.base} .server=${this.host.server}></efex-install>`;
  }
}

if (!customElements.get("efex-settings")) customElements.define("efex-settings", EfexSettings);
