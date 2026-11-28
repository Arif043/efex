// The inbox of the workspace: what waits for the user, the automations, what they did, and the events
// the apps reported. Here a person stays in the loop: nothing marked "confirm" runs without a yes.
import { h, t } from "./dom.js";
import { post } from "./host.js";

const run = (command, positional = [], options = {}) => post("run", { command, positional, options })
  .then((done) => { if (!done.ok) throw new Error(done.error.replace(/^Error: /, "")); });

function item(entry, reload, problem) {
  const task = entry.kind === "approval" ? h("textarea", { rows: 4 }, entry.payload.prompt || entry.detail) : null;
  const say = (decision) => run("answer", [String(entry.id), decision], task && decision === "yes" ? { prompt: task.value } : {}).then(reload, problem);
  const buttons = entry.kind === "notice" ? [h("button", { onclick: () => say("yes") }, t("Seen"))]
    : [h("button", { class: "primary", onclick: () => say("yes") }, t(entry.kind === "approval" ? "Run it" : "Allow")), h("button", { onclick: () => say("no") }, t("No"))];
  return h("article", { class: `item ${entry.kind}` }, h("b", null, entry.title), h("small", null, entry.created.replace("T", " ")),
    task || h("pre", null, entry.detail), h("div", { class: "row" }, buttons));
}

function automation(entry, reload, problem) {
  const when = (entry.when || []).map(([field, op, value]) => `${field} ${op} ${value}`).join(", ");
  return h("article", { class: "item" }, h("b", null, entry.name), h("small", null, [entry.on, when, t(entry.mode)].filter(Boolean).join(" · ")),
    h("pre", null, entry.prompt), h("div", { class: "row" }, h("button", { onclick: () => run("automation-remove", [entry.name]).then(reload, problem) }, t("Remove"))));
}

// The form is built from what the apps declare: choose an event, its arguments are offered for the prompt.
function form(types, reload, problem) {
  const names = Object.keys(types).sort();
  const on = h("select", null, names.map((name) => h("option", { value: name }, `${name} · ${types[name].title}`)));
  const offered = h("small", { class: "hint" });
  const offer = () => { offered.textContent = `${t("Arguments")}: ${Object.entries(types[on.value]?.args || {}).map(([arg, kind]) => `{${arg}} ${kind}`).join(", ")}`; };
  on.addEventListener("change", offer);
  offer();
  const name = h("input", { placeholder: t("name, e.g. thank-you"), required: "" });
  const prompt = h("textarea", { rows: 3, placeholder: t("Task for the agent of the workspace"), required: "" });
  const when = h("input", { placeholder: t("optional condition, e.g. value>=5000") });
  const mode = h("select", null, h("option", { value: "confirm" }, t("confirm")), h("option", { value: "auto" }, t("auto")));
  const add = (event) => {
    event.preventDefault();
    run("automation-add", [], { name: name.value.trim(), on: on.value, prompt: prompt.value, mode: mode.value, when: when.value.trim() || null }).then(reload, problem);
  };
  return h("form", { class: "item", onsubmit: add }, h("b", null, t("New automation")), on, offered, prompt, when,
    h("div", { class: "row" }, name, mode, h("button", { class: "primary" }, t("Add"))));
}

const runLine = (entry) => h("details", { class: "item" }, h("summary", null, `${entry.started.replace("T", " ")} · ${entry.automation} · ${entry.state}`),
  h("small", null, entry.event), h("pre", null, entry.answer || entry.prompt));
const eventLine = (entry) => h("div", { class: "line" }, h("code", null, `${entry.app}:${entry.type}`),
  Object.values(JSON.parse(entry.args)).slice(1).join(" · "), entry.quiet ? h("small", null, ` (${t("during a run, started nothing")})`) : null);

export function inboxPage(target, data, reload) {
  const note = h("p", { class: "note bad", hidden: "" });
  const problem = (error) => { note.textContent = error.message; note.hidden = false; };
  const section = (title, children, empty) => h("section", null, h("h2", null, t(title)), children.length ? children : h("p", { class: "hint" }, t(empty)));
  const names = Object.keys(data.types);
  target.replaceChildren(note,
    section("Waits for you", data.items.map((entry) => item(entry, reload, problem)), "Nothing waits."),
    section("Automations", [...data.automations.map((entry) => automation(entry, reload, problem)), names.length ? form(data.types, reload, problem) : null].filter(Boolean),
      "No app declares events."),
    section("Runs", data.runs.map(runLine), "Nothing ran yet."),
    section("Events", data.events.map(eventLine), "No event yet."));
}
