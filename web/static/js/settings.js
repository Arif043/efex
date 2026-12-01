// The settings of the workspace, as grouped lists: its name, how it looks on this device, its apps, when the
// agent may call and whose voice it has. It is the element <aios-settings>.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { calling } from "./calling.js";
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
const own = css`:host { gap: 24px; }`;

export class AiosSettings extends Page {
  // data: the root and its apps. desk: when the agent may call and its voice. worn: the look that is worn, look:
  // who changes it (look.js). dockMode: how the dock behaves; another one is asked for with the event "dock".
  static properties = { ...Page.properties, data: { attribute: false }, desk: { attribute: false }, worn: { attribute: false },
    look: { attribute: false }, dockMode: {} };
  static styles = [pageStyles, iconStyles, wallPicture, own];

  get workspace() {
    const save = (event) => this.act("rename", [], { title: event.currentTarget.closest("ui-row").querySelector("ui-input").value.trim() });
    const name = html`<ui-input class="long" label=${t("Name")} .value=${this.data.title} @enter=${save}></ui-input><ui-button @click=${save}>${t("Save")}</ui-button>`;
    return group("Workspace", [cell(nothing, t("Name"), "", name), cell(nothing, t("Folder"), this.data.root, nothing)]);
  }

  get apps() {
    const { apps } = this.data;
    const rows = apps.length ? apps.map((app) => cell(appIcon(app, "small"), app.title, [app.purpose, app.folder].filter(Boolean).join(" · "), nothing))
      : cell(nothing, t("No app yet."), "", nothing);
    return group("Apps", rows, html`${t("Add one in a terminal:")} <code>aios.py add &lt;skill&gt; &lt;folder&gt;</code>`);
  }

  render() {
    return html`<h1>${t("Settings")}</h1>${this.workspace}${display(this)}${this.apps}${calling(this)}${voicing(this)}${this.note}`;
  }
}

if (!customElements.get("aios-settings")) customElements.define("aios-settings", AiosSettings);
