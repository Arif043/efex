// The inbox of the workspace: what waits for the user, the automations, what they did, and the events
// the apps reported. Here a person stays in the loop: nothing marked "confirm" runs without a yes.
import { h, language, t } from "./dom.js";
import { post } from "./host.js";

const run = (command, positional = [], options = {}) => post("run", { command, positional, options })
  .then((done) => { if (!done.ok) throw new Error(done.error.replace(/^Error: /, "")); });

// An event by the name people read: "CRM: Deal gewonnen" instead of crm:deal.won.
function named(on, data) {
  const [app, kind] = (on || "").split(/[: ]/);
  const title = data.types[`${app}:${kind}`]?.title;
  const words = title && typeof title === "object" ? title[language] || title.en : title;
  return words ? `${data.apps[app] || app}: ${words}` : on;
}

const DAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"];

// "Mo, Di · 08:00–18:00", nothing for an automation that is always active.
function active(window) {
  const days = (window?.days || []).map((day) => t(DAYS[day])).join(", ");
  return [days, window?.from ? `${window.from}–${window.to}` : ""].filter(Boolean).join(" · ");
}

function item(entry, reload, problem, data) {
  const task = entry.kind === "approval" ? h("textarea", { rows: 4 }, entry.payload.prompt || entry.detail) : null;
  const say = (decision) => run("answer", [String(entry.id), decision], task && decision === "yes" ? { prompt: task.value } : {}).then(reload, problem);
  const buttons = entry.kind === "notice" ? [h("button", { onclick: () => say("yes") }, t("Seen"))]
    : [h("button", { class: "primary", onclick: () => say("yes") }, t(entry.kind === "approval" ? "Run it" : "Allow")), h("button", { onclick: () => say("no") }, t("No"))];
  const state = entry.payload.state ? ` · ${t(entry.payload.state)}` : "";
  const title = entry.payload.on ? `${named(entry.payload.on, data)}${state}` : entry.title;
  return h("article", { class: `item ${entry.kind}` }, h("b", null, title), h("small", null, entry.created.replace("T", " ")),
    task || h("pre", null, entry.detail), h("div", { class: "row" }, buttons));
}

function automation(entry, reload, problem, data) {
  const when = (entry.when || []).map(([field, op, value]) => `${field} ${op} ${value}`).join(", ");
  return h("article", { class: "item" }, h("b", null, named(entry.on, data)), h("small", null, [when, t(entry.mode), active(entry.active)].filter(Boolean).join(" · ")),
    h("pre", null, entry.prompt), h("div", { class: "row" }, h("button", { onclick: () => run("automation-remove", [entry.name]).then(reload, problem) }, t("Remove"))));
}

// An automation is three things: the event, the prompt for the agent, the mode. The form is built from
// what the apps declare: choose an event, its arguments are offered for the prompt.
function form(data, reload, problem) {
  const types = data.types;
  const names = Object.keys(types).sort();
  const on = h("select", { "aria-label": t("Event") }, names.map((name) => h("option", { value: name }, named(name, data))));
  const offered = h("small", { class: "hint" });
  const offer = () => { offered.textContent = `${t("Arguments")}: ${Object.entries(types[on.value]?.args || {}).map(([arg, kind]) => `{${arg}} ${kind}`).join(", ")}`; };
  on.addEventListener("change", offer);
  offer();
  const prompt = h("textarea", { rows: 3, placeholder: t("Task for the agent of the workspace"), "aria-label": t("Prompt"), required: "" });
  const mode = h("select", { "aria-label": t("Mode") }, h("option", { value: "confirm" }, t("confirm")), h("option", { value: "auto" }, t("auto")));
  const boxes = DAYS.map((day) => h("label", { class: "day" }, h("input", { type: "checkbox", value: day, checked: "" }), t(day)));
  const from = h("input", { type: "time", "aria-label": t("from") });
  const to = h("input", { type: "time", "aria-label": t("to") });
  const add = (event) => {
    event.preventDefault();
    const chosen = boxes.map((box) => box.firstChild).filter((box) => box.checked).map((box) => box.value);
    const days = chosen.length === DAYS.length ? null : chosen.join(",");  // every day is the default, not a limit
    run("automation-add", [], { on: on.value, prompt: prompt.value, mode: mode.value, days, from: from.value || null, to: to.value || null }).then(reload, problem);
  };
  return h("form", { class: "item", onsubmit: add }, h("b", null, t("New automation")), on, prompt, offered,
    h("div", { class: "row wrap" }, h("small", null, t("Active")), boxes, from, "–", to),
    h("div", { class: "row" }, mode, h("button", { class: "primary" }, t("Add"))));
}

const runLine = (entry, data) => h("details", { class: "item" }, h("summary", null, `${entry.started.replace("T", " ")} · ${named(entry.event, data)} · ${t(entry.state)}`),
  h("small", null, entry.prompt), h("pre", null, entry.answer));
const eventLine = (entry, data) => h("div", { class: "line" }, h("b", null, named(`${entry.app}:${entry.type}`, data)),
  Object.values(JSON.parse(entry.args)).slice(1).join(" · "), entry.quiet ? h("small", null, ` (${t("during a run, started nothing")})`) : null);

export function inboxPage(target, data, reload) {
  const note = h("p", { class: "note bad", hidden: "" });
  const problem = (error) => { note.textContent = error.message; note.hidden = false; };
  const section = (title, children, empty) => h("section", null, h("h2", null, t(title)), children.length ? children : h("p", { class: "hint" }, t(empty)));
  const names = Object.keys(data.types);
  target.replaceChildren(note,
    section("Waits for you", data.items.map((entry) => item(entry, reload, problem, data)), "Nothing waits."),
    section("Automations", [...data.automations.map((entry) => automation(entry, reload, problem, data)), names.length ? form(data, reload, problem) : null].filter(Boolean),
      "No app declares events."),
    section("Runs", data.runs.map((entry) => runLine(entry, data)), "Nothing ran yet."),
    section("Events", data.events.map((entry) => eventLine(entry, data)), "No event yet."));
}
