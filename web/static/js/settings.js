// The settings of the workspace, as grouped lists: its name, how it looks on this device, its apps, the
// automations, and what ran. It is the element <aios-settings>.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { DAYS } from "./automation.js";
import { calling } from "./calling.js";
import { voicing } from "./voicing.js";
import { display } from "./display.js";
import { appIcon, icon } from "./icons.js";
import { named } from "./inbox.js";
import { Page } from "./page.js";
import { iconStyles, pageStyles } from "./styles-page.js";
import { wallPicture } from "./styles-wall.js";
import { t } from "./texts.js";

// A group of rows and a row, from the design system (ui/group.js). foot: a text, or a template for a longer one.
const group = (title, rows, foot) => html`<ui-group heading=${t(title)} foot=${typeof foot === "string" ? foot : nothing}>${rows}
  ${foot && typeof foot !== "string" ? html`<p slot="foot" class="foot">${foot}</p>` : nothing}</ui-group>`;
const cell = (lead, title, detail, trail) => html`<ui-row label=${title} detail=${detail || nothing}>${lead === nothing ? nothing : html`<span slot="lead">${lead}</span>`}${trail}</ui-row>`;
const own = css`
:host { gap: 24px; }
.ran { margin: 0; color: var(--ui-muted); font-size: var(--ui-small); white-space: pre-wrap; overflow-wrap: anywhere; }`;

// "Mo, Di · 08:00–18:00", nothing for an automation that is always active.
function active(window) {
  const days = (window?.days || []).map((day) => t(DAYS[day])).join(", ");
  return [days, window?.from ? `${window.from}–${window.to}` : ""].filter(Boolean).join(" · ");
}

const ran = (entry, desk) => html`<ui-fold label=${named(entry.event, desk)} detail=${`${entry.started.replace("T", " ").slice(5, 16)} · ${t(entry.state)}`}>
  <ui-row wide><p class="ran">${entry.answer || entry.prompt}</p></ui-row></ui-fold>`;
const happened = (entry, desk) => cell(nothing, named(`${entry.app}:${entry.type}`, desk),
  [...Object.values(JSON.parse(entry.args)).slice(1), entry.quiet === 1 ? t("during a run, started nothing") : entry.quiet === 2 ? t("waits for the agent") : ""].filter((part) => part !== "").join(" · "), nothing);

export class AiosSettings extends Page {
  // data: the root and its apps. desk: automations, runs, events. worn: the look that is worn, look: who changes
  // it (look.js). dockMode: how the dock behaves; another one is asked for with the event "dock". adding: the
  // sheet for a new automation is open.
  static properties = { ...Page.properties, data: { attribute: false }, desk: { attribute: false }, worn: { attribute: false },
    look: { attribute: false }, dockMode: {}, adding: { state: true } };
  static styles = [pageStyles, iconStyles, wallPicture, own];

  constructor() {
    super();
    this.adding = false;
  }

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

  get automations() {
    const { desk } = this;
    const rows = desk.automations.map((entry) => cell(nothing, named(entry.on, desk), [t(entry.mode), entry.queue ? t("Queue") : "", active(entry.active)].filter(Boolean).join(" · "),
      html`<ui-button kind="bad" @click=${() => this.act("automation-remove", [entry.name])}>${t("Remove")}</ui-button>`));
    const known = Object.keys(desk.types).length > 0;
    const add = known ? html`<ui-row><ui-button kind="quiet" @click=${() => { this.adding = true; }}>${icon("plus")}${t("New automation")}</ui-button></ui-row>` : nothing;
    return group("Automations", [rows, add], t(known ? "On an event of an app the agent of the workspace gets a task." : "No app declares events."));
  }

  render() {
    const { desk } = this;
    return html`<h1>${t("Settings")}</h1>${this.workspace}${display(this)}${this.apps}${this.automations}${calling(this)}${voicing(this)}
      ${desk.runs.length ? group("Runs", desk.runs.map((entry) => ran(entry, desk))) : nothing}
      ${desk.events.length ? group("Events", desk.events.map((entry) => happened(entry, desk))) : nothing}${this.note}
      <aios-automation .desk=${desk} .run=${this.run} ?open=${this.adding} @close=${() => { this.adding = false; }}></aios-automation>`;
  }
}

if (!customElements.get("aios-settings")) customElements.define("aios-settings", AiosSettings);
