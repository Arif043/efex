// The inbox: what waits for the user. An automation that asks before it runs, a question of an app's
// agent, a notice of what ran. Here a person stays in the loop.
import { html } from "../kit/vendor/lit.js";
import { markdown } from "../kit/markdown.js";
import { language, t } from "./texts.js";

// An event by the name people read: "CRM: Deal gewonnen" instead of crm:deal.won.
export function named(on, desk) {
  const [app, kind] = (on || "").split(/[: ]/);
  const title = desk.types[`${app}:${kind}`]?.title;
  const words = title && typeof title === "object" ? title[language] || title.en : title;
  return words ? `${desk.apps[app] || app}: ${words}` : on;
}

function item(entry, shell) {
  const approval = entry.kind === "approval";
  const say = (decision) => (event) => {
    const task = event.currentTarget.closest("ui-card").querySelector("ui-text");
    shell.run("answer", [String(entry.id), decision], task && decision === "yes" ? { prompt: task.value } : {});
  };
  const state = entry.payload.state ? ` · ${t(entry.payload.state)}` : "";
  const title = entry.payload.on ? `${named(entry.payload.on, shell.desk)}${state}` : entry.title;
  const buttons = entry.kind === "notice" ? html`<ui-button slot="actions" @click=${say("yes")}>${t("Seen")}</ui-button>`
    : html`<ui-button slot="actions" @click=${say("no")}>${t("No")}</ui-button><ui-button slot="actions" kind="filled" @click=${say("yes")}>${t(approval ? "Run it" : "Allow")}</ui-button>`;
  return html`<ui-card heading=${title} meta=${entry.created.slice(11, 16)}>
    ${approval ? html`<ui-text rows="3" label=${t("Task for the agent")} .value=${entry.payload.prompt || entry.detail}></ui-text>`
      : html`<div class="said">${markdown(entry.detail)}</div>`}${buttons}</ui-card>`;
}

export function inbox(shell) {
  const items = shell.desk?.items || [];
  const empty = html`<ui-empty heading=${t("Nothing waits.")} text=${t("An automation that asks first, or an agent that needs a yes, shows up here.")}></ui-empty>`;
  return html`<h1>${t("Inbox")}</h1>${items.length ? items.map((entry) => item(entry, shell)) : empty}`;
}
