// The settings of the workspace, as grouped lists: its name, its apps, the automations, and what ran.
import { html, nothing } from "../kit/vendor/lit.js";
import { DOCK_MODES, setDock } from "./dock.js";
import { appIcon, icon } from "./icons.js";
import { named } from "./inbox.js";
import { t } from "./texts.js";

export const DAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"];
const group = (title, cells, foot) => html`<section class="group"><h2>${t(title)}</h2><div class="cells">${cells}</div>
  ${foot ? html`<p class="foot">${foot}</p>` : nothing}</section>`;
const cell = (lead, title, detail, trail) => html`<div class="cell">${lead}<div class="what">${title}${detail ? html`<small>${detail}</small>` : nothing}</div>${trail}</div>`;

// "Mo, Di · 08:00–18:00", nothing for an automation that is always active.
function active(window) {
  const days = (window?.days || []).map((day) => t(DAYS[day])).join(", ");
  return [days, window?.from ? `${window.from}–${window.to}` : ""].filter(Boolean).join(" · ");
}

function workspace(shell) {
  const save = (event) => shell.run("rename", [], { title: event.currentTarget.previousElementSibling.value.trim() });
  const name = html`<span class="edit"><input aria-label=${t("Name")} .value=${shell.data.title}><button @click=${save}>${t("Save")}</button></span>`;
  return group("Workspace", [cell(nothing, t("Name"), "", name), cell(nothing, t("Folder"), shell.data.root, nothing)]);
}

// How the workspace looks and moves on this device. Kept by the browser, so each device has its own.
function display(shell) {
  const choice = html`<select class="pick" aria-label=${t("Dock")} @change=${(event) => setDock(shell, event.target.value)}>
    ${DOCK_MODES.map(([mode, text]) => html`<option value=${mode} ?selected=${mode === shell.dockMode}>${t(text)}</option>`)}</select>`;
  return group("Display", [cell(nothing, t("Dock"), "", choice)],
    t("Hidden, the dock comes up when the pointer meets the bottom edge. On a device without a pointer it always stays. This choice applies to this browser."));
}

function automations(shell) {
  const { desk } = shell;
  const rows = desk.automations.map((entry) => cell(nothing, named(entry.on, desk), [t(entry.mode), entry.queue ? t("Queue") : "", active(entry.active)].filter(Boolean).join(" · "),
    html`<button class="quiet bad" @click=${() => shell.run("automation-remove", [entry.name])}>${t("Remove")}</button>`));
  const known = Object.keys(desk.types).length > 0;
  const add = known ? html`<button class="cell add" @click=${() => { shell.sheet = true; }}>${icon("plus")}${t("New automation")}</button>` : nothing;
  return group("Automations", [rows, add], t(known ? "On an event of an app the agent of the workspace gets a task." : "No app declares events."));
}

const ran = (entry, desk) => html`<details class="cell fold"><summary><div class="what">${named(entry.event, desk)}
  <small>${entry.started.replace("T", " ").slice(5, 16)} · ${t(entry.state)}</small></div></summary><p>${entry.answer || entry.prompt}</p></details>`;
const happened = (entry, desk) => cell(nothing, named(`${entry.app}:${entry.type}`, desk),
  [...Object.values(JSON.parse(entry.args)).slice(1), entry.quiet === 1 ? t("during a run, started nothing") : entry.quiet === 2 ? t("waits for the agent") : ""].filter((part) => part !== "").join(" · "), nothing);

export function settings(shell) {
  const { data, desk } = shell;
  const apps = data.apps.length ? data.apps.map((app) => cell(appIcon(app, "small"), app.title, app.folder, nothing)) : cell(nothing, t("No app yet."), "", nothing);
  return html`<h1>${t("Settings")}</h1>${workspace(shell)}${display(shell)}
    ${group("Apps", apps, html`${t("Add one in a terminal:")} <code>aios.py add &lt;skill&gt; &lt;folder&gt;</code>`)}
    ${automations(shell)}
    ${desk.runs.length ? group("Runs", desk.runs.map((entry) => ran(entry, desk))) : nothing}
    ${desk.events.length ? group("Events", desk.events.map((entry) => happened(entry, desk))) : nothing}`;
}
