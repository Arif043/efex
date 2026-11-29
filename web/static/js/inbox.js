// The inbox: what waits for the user. An automation that asks before it runs, a question of an app's
// agent, a notice of what ran. Here a person stays in the loop.
import { h, show, language, t } from "./dom.js";
import { post } from "./host.js";
import { markdown } from "../kit/markdown.js";

export const run = (command, positional = [], options = {}) => post("run", { command, positional, options })
  .then((done) => { if (!done.ok) throw new Error(done.error.replace(/^Error: /, "")); });

// An event by the name people read: "CRM: Deal gewonnen" instead of crm:deal.won.
export function named(on, data) {
  const [app, kind] = (on || "").split(/[: ]/);
  const title = data.types[`${app}:${kind}`]?.title;
  const words = title && typeof title === "object" ? title[language] || title.en : title;
  return words ? `${data.apps[app] || app}: ${words}` : on;
}

function item(entry, reload, problem, data) {
  const task = entry.kind === "approval" ? h("textarea", { rows: 3, "aria-label": t("Task for the agent") }, entry.payload.prompt || entry.detail) : null;
  const say = (decision) => run("answer", [String(entry.id), decision], task && decision === "yes" ? { prompt: task.value } : {}).then(reload, problem);
  const buttons = entry.kind === "notice" ? [h("button", { onclick: () => say("yes") }, t("Seen"))]
    : [h("button", { onclick: () => say("no") }, t("No")), h("button", { class: "primary", onclick: () => say("yes") }, t(entry.kind === "approval" ? "Run it" : "Allow"))];
  const state = entry.payload.state ? ` · ${t(entry.payload.state)}` : "";
  const title = entry.payload.on ? `${named(entry.payload.on, data)}${state}` : entry.title;
  return h("article", { class: `card ${entry.kind}` }, h("header", null, h("b", null, title), h("small", null, entry.created.slice(11, 16))),
    task || h("div", { class: "said" }, markdown(entry.detail)), h("footer", null, buttons));
}

export function inboxPage(target, data, reload) {
  const note = h("p", { class: "error", hidden: "" });
  const problem = (error) => { note.textContent = error.message; note.hidden = false; };
  const empty = h("div", { class: "empty" }, h("b", null, t("Nothing waits.")),
    h("p", null, t("An automation that asks first, or an agent that needs a yes, shows up here.")));
  show(target, h("h1", null, t("Inbox")), note, data.items.length ? data.items.map((entry) => item(entry, reload, problem, data)) : empty);
}
