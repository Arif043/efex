// The settings of the workspace, as grouped lists: its name, its apps, the automations, and what ran.
import { automationSheet } from "./automation.js";
import { h, show, t } from "./dom.js";
import { appIcon, icon } from "./icons.js";
import { named, run } from "./inbox.js";

const DAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"];
const group = (title, cells, foot) => h("section", { class: "group" }, h("h2", null, t(title)), h("div", { class: "cells" }, cells), foot ? h("p", { class: "foot" }, foot) : null);
const cell = (lead, title, detail, trail) => h("div", { class: "cell" }, lead, h("div", { class: "what" }, title, detail ? h("small", null, detail) : null), trail);

// "Mo, Di · 08:00–18:00", nothing for an automation that is always active.
function active(window) {
  const days = (window?.days || []).map((day) => t(DAYS[day])).join(", ");
  return [days, window?.from ? `${window.from}–${window.to}` : ""].filter(Boolean).join(" · ");
}

function workspace(root, reload, problem) {
  const name = h("input", { value: root.title, "aria-label": t("Name") });
  name.value = root.title;
  const save = h("button", { onclick: () => run("rename", [], { title: name.value.trim() }).then(reload, problem) }, t("Save"));
  return group("Workspace", [cell(null, t("Name"), null, h("span", { class: "edit" }, name, save)), cell(null, t("Folder"), root.root)]);
}

function automations(desk, reload, problem) {
  const rows = desk.automations.map((entry) => cell(null, named(entry.on, desk), [t(entry.mode), active(entry.active)].filter(Boolean).join(" · "),
    h("button", { class: "quiet bad", onclick: () => run("automation-remove", [entry.name]).then(reload, problem) }, t("Remove"))));
  const add = Object.keys(desk.types).length ? h("button", { class: "cell add", onclick: () => automationSheet(desk, reload) }, icon("plus"), t("New automation")) : null;
  return group("Automations", [...rows, add], rows.length || add ? t("On an event of an app the agent of the workspace gets a task.") : t("No app declares events."));
}

const ran = (entry, desk) => h("details", { class: "cell fold" }, h("summary", null, h("div", { class: "what" }, named(entry.event, desk),
  h("small", null, `${entry.started.replace("T", " ").slice(5, 16)} · ${t(entry.state)}`))), h("p", null, entry.answer || entry.prompt));
const happened = (entry, desk) => cell(null, named(`${entry.app}:${entry.type}`, desk),
  [...Object.values(JSON.parse(entry.args)).slice(1), entry.quiet ? t("during a run, started nothing") : ""].filter((part) => part !== "").join(" · "));

export function settingsPage(target, root, desk, reload) {
  const note = h("p", { class: "error", hidden: "" });
  const problem = (error) => { note.textContent = error.message; note.hidden = false; };
  const apps = root.apps.map((app) => cell(appIcon(app, "small"), app.title, app.folder));
  show(target, h("h1", null, t("Settings")), note, workspace(root, reload, problem),
    group("Apps", apps.length ? apps : [cell(null, t("No app yet."))], [t("Add one in a terminal:"), " ", h("code", null, "aios.py add <skill> <folder>")]),
    automations(desk, reload, problem),
    desk.runs.length ? group("Runs", desk.runs.map((entry) => ran(entry, desk))) : null,
    desk.events.length ? group("Events", desk.events.map((entry) => happened(entry, desk))) : null);
}
