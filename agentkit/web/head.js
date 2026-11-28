// The head of the chat: who answers, with which model, and the way to a new chat.
import { h } from "./dom.js";
import { icon } from "./icons.js";
import { openMenu } from "./menu.js";
import { t } from "./texts.js";

const MODEL = "model";  // the model the user chose last, per agent
// Not an agent: the server takes the agents in turn and moves on when one has used up its quota.
export const AUTO = { name: "auto", label: "Automatic", logo: "auto", available: true, models: [] };

// The maker's mark of an agent, drawn from a file in img/ through a CSS mask.
export const logo = (agent) => h("span", { class: `logo ${agent.logo}`, "aria-hidden": "true" });
const named = (agent) => (agent === AUTO ? t(agent.label) : agent.label);

// Leaving the choice to the server only makes sense with two agents to choose from.
export function choices(agents) {
  return agents.filter((agent) => agent.available).length > 1 ? [AUTO, ...agents] : agents;
}

// The model of each agent is remembered on its own. A change needs no new chat: the server
// restarts the agent with the same session.
export function model(panel, agent) {
  const chosen = localStorage.getItem(panel.key(`${MODEL}-${agent.name}`)) || "";
  return agent.models.find((item) => item.id === chosen) || agent.models[0];
}

function agentMenu(anchor, panel) {
  openMenu(anchor, panel.agents.map((agent) => [[logo(agent), named(agent)], () => panel.choose(agent),
    { checked: agent.name === panel.state.agent, disabled: !agent.available,
      detail: agent.available ? "" : t("not installed") }]));
}

function modelMenu(anchor, panel, agent) {
  const pick = (item) => () => { localStorage.setItem(panel.key(`${MODEL}-${agent.name}`), item.id); panel.draw(); };
  openMenu(anchor, agent.models.map((item) => [item.id ? item.label : t("Default model"), pick(item),
    { checked: item.id === model(panel, agent).id }]));
}

function modelPicker(panel, agent) {
  if (!agent || agent.models.length < 2) return null;
  const name = model(panel, agent).id ? model(panel, agent).label : t("Default model");
  return h("button", { class: "picker model", "aria-haspopup": "menu", "aria-label": `${t("Model")}: ${name}`,
    onclick: (event) => modelMenu(event.currentTarget, panel, agent) }, name, icon("down"));
}

// In automatic mode the head also says who answers at the moment.
function answering(panel, current) {
  const by = current === AUTO && panel.agents.find((agent) => agent.name === panel.state.by);
  return by ? h("span", { class: "by" }, logo(by), by.label) : null;
}

export function header(panel) {
  const current = panel.agents.find((agent) => agent.name === panel.state.agent);
  const label = current ? named(current) : t("No agent");
  const picker = h("button", { class: "picker", "aria-haspopup": "menu", "aria-label": `${t("Agent")}: ${label}`,
    onclick: (event) => agentMenu(event.currentTarget, panel) }, current ? logo(current) : null, label, icon("down"));
  return h("header", null, picker, modelPicker(panel, current), answering(panel, current), h("span", { class: "gap" }),
    h("button", { class: "quiet", onclick: () => panel.reset() }, t("New chat")),
    panel.options.onClose ? h("button", { class: "quiet close round", "aria-label": t("Close chat"),
      onclick: () => panel.options.onClose() }, icon("close")) : null);
}
