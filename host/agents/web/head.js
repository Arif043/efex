// The head of the chat: who answers, with which model, and the way to a new chat.
import { html, nothing } from "./vendor/lit.js";
import { browse } from "./history.js";
import { icon } from "./icons.js";
import { logo } from "./logos.js";
import { t } from "./texts.js";

const MODEL = "model";  // the model the user chose last, per agent
// Not an agent: the server takes the agents in turn and moves on when one has used up its quota.
export const AUTO = { name: "auto", label: "Automatic", logo: "auto", available: true, models: [] };

const named = (agent) => (agent === AUTO ? t(agent.label) : agent.label);
const modelName = (model) => (model.id ? model.label : t("Default model"));

// Leaving the choice to the server only makes sense with two agents to choose from.
export function choices(agents) {
  return agents.filter((agent) => agent.available).length > 1 ? [AUTO, ...agents] : agents;
}

// The model of each agent is remembered on its own. A change needs no new chat: the server
// restarts the agent with the same session.
export function model(chat, agent) {
  const chosen = localStorage.getItem(chat.key(`${MODEL}-${agent.name}`)) || "";
  return agent.models.find((item) => item.id === chosen) || agent.models[0];
}

const agentItems = (chat) => chat.agents.map((agent) => ({ label: html`${logo(agent)}${named(agent)}`, act: () => chat.choose(agent),
  checked: agent.name === chat.state.agent, disabled: !agent.available, detail: agent.available ? "" : t("not installed") }));

function modelItems(chat, agent) {
  const pick = (item) => () => { localStorage.setItem(chat.key(`${MODEL}-${agent.name}`), item.id); chat.requestUpdate(); };
  return agent.models.map((item) => ({ label: modelName(item), act: pick(item), checked: item.id === model(chat, agent).id }));
}

function modelPicker(chat, agent) {
  if (!agent || agent.models.length < 2) return nothing;
  const name = modelName(model(chat, agent));
  return html`<button class="picker model" aria-haspopup="menu" aria-label=${`${t("Model")}: ${name}`}
    @click=${(event) => chat.openMenu(event.currentTarget, modelItems(chat, agent))}><span class="name">${name}</span>${icon("down")}</button>`;
}

// In automatic mode the head also says who answers at the moment.
function answering(chat, current) {
  const by = current === AUTO && chat.agents.find((agent) => agent.name === chat.state.by);
  return by ? html`<span class="by">${logo(by)}${by.label}</span>` : nothing;
}

export function header(chat) {
  const current = chat.agents.find((agent) => agent.name === chat.state.agent);
  const label = current ? named(current) : t("No agent");
  return html`<header>
    <button class="picker" aria-haspopup="menu" aria-label=${`${t("Agent")}: ${label}`}
      @click=${(event) => chat.openMenu(event.currentTarget, agentItems(chat))}>${current ? logo(current) : nothing}<span class="name">${label}</span>${icon("down")}</button>
    ${modelPicker(chat, current)}${answering(chat, current)}<span class="gap"></span>
    ${chat.kept ? html`<button class="quiet" aria-pressed=${String(chat.view === "chats")} @click=${() => browse(chat)}>${t("Chats")}</button>` : nothing}
    <button class="quiet" @click=${() => chat.reset()}>${t("New chat")}</button>
    ${chat.closable ? html`<button class="quiet close round" aria-label=${t("Close chat")} @click=${() => chat.dispatchEvent(new CustomEvent("close"))}>${icon("close")}</button>` : nothing}
  </header>`;
}

// The menu under a button: a choice, a click elsewhere or Escape closes it. An item that says whether it is
// `checked` is one of a choice and shows a tick; one without is a command, in red if it is `bad`.
export function menu(chat) {
  if (!chat.menu) return nothing;
  const choose = (item) => () => { chat.menu = null; item.act(); };
  const choice = (item) => "checked" in item;
  return html`<div class="menu" role="menu" style=${chat.menu.style}>${chat.menu.items.map((item) => html`<div class="item">
    <button class=${item.bad ? "bad" : ""} role=${choice(item) ? "menuitemradio" : "menuitem"} aria-checked=${choice(item) ? String(Boolean(item.checked)) : nothing} ?disabled=${item.disabled} @click=${choose(item)}>
      ${choice(item) ? html`<span class="chosen">${item.checked ? "✓" : ""}</span>` : nothing}<span>${item.label}${item.detail ? html`<small>${item.detail}</small>` : nothing}</span>
    </button></div>`)}</div>`;
}
