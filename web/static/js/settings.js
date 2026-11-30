// The settings of the workspace, as grouped lists: its name, its apps, the automations, and what ran.
import { html, nothing } from "../kit/vendor/lit.js";
import { display } from "./display.js";
import { appIcon, icon } from "./icons.js";
import { named } from "./inbox.js";
import { t } from "./texts.js";

export const DAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"];
// A group of rows and a row, from the design system (ui/group.js). foot: a text, or a template for a longer one.
const group = (title, rows, foot) => html`<ui-group heading=${t(title)} foot=${typeof foot === "string" ? foot : nothing}>${rows}
  ${foot && typeof foot !== "string" ? html`<p slot="foot" class="foot">${foot}</p>` : nothing}</ui-group>`;
const cell = (lead, title, detail, trail) => html`<ui-row label=${title} detail=${detail || nothing}>${lead === nothing ? nothing : html`<span slot="lead">${lead}</span>`}${trail}</ui-row>`;

// "Mo, Di · 08:00–18:00", nothing for an automation that is always active.
function active(window) {
  const days = (window?.days || []).map((day) => t(DAYS[day])).join(", ");
  return [days, window?.from ? `${window.from}–${window.to}` : ""].filter(Boolean).join(" · ");
}

function workspace(shell) {
  const save = (event) => shell.run("rename", [], { title: event.currentTarget.closest("ui-row").querySelector("ui-input").value.trim() });
  const name = html`<ui-input class="long" label=${t("Name")} .value=${shell.data.title} @enter=${save}></ui-input><ui-button @click=${save}>${t("Save")}</ui-button>`;
  return group("Workspace", [cell(nothing, t("Name"), "", name), cell(nothing, t("Folder"), shell.data.root, nothing)]);
}

function automations(shell) {
  const { desk } = shell;
  const rows = desk.automations.map((entry) => cell(nothing, named(entry.on, desk), [t(entry.mode), entry.queue ? t("Queue") : "", active(entry.active)].filter(Boolean).join(" · "),
    html`<ui-button kind="bad" @click=${() => shell.run("automation-remove", [entry.name])}>${t("Remove")}</ui-button>`));
  const known = Object.keys(desk.types).length > 0;
  const add = known ? html`<ui-row><ui-button kind="quiet" @click=${() => { shell.sheet = true; }}>${icon("plus")}${t("New automation")}</ui-button></ui-row>` : nothing;
  return group("Automations", [rows, add], t(known ? "On an event of an app the agent of the workspace gets a task." : "No app declares events."));
}

const ran = (entry, desk) => html`<ui-fold label=${named(entry.event, desk)} detail=${`${entry.started.replace("T", " ").slice(5, 16)} · ${t(entry.state)}`}>
  <ui-row wide><p class="ran">${entry.answer || entry.prompt}</p></ui-row></ui-fold>`;
const happened = (entry, desk) => cell(nothing, named(`${entry.app}:${entry.type}`, desk),
  [...Object.values(JSON.parse(entry.args)).slice(1), entry.quiet === 1 ? t("during a run, started nothing") : entry.quiet === 2 ? t("waits for the agent") : ""].filter((part) => part !== "").join(" · "), nothing);

export function settings(shell) {
  const { data, desk } = shell;
  const apps = data.apps.length ? data.apps.map((app) => cell(appIcon(app, "small"), app.title, [app.purpose, app.folder].filter(Boolean).join(" · "), nothing)) : cell(nothing, t("No app yet."), "", nothing);
  return html`<h1>${t("Settings")}</h1>${workspace(shell)}${display(shell)}
    ${group("Apps", apps, html`${t("Add one in a terminal:")} <code>aios.py add &lt;skill&gt; &lt;folder&gt;</code>`)}
    ${automations(shell)}
    ${desk.runs.length ? group("Runs", desk.runs.map((entry) => ran(entry, desk))) : nothing}
    ${desk.events.length ? group("Events", desk.events.map((entry) => happened(entry, desk))) : nothing}`;
}
