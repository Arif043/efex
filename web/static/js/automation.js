// The sheet for an automation, a new one or one that is changed: what people call it, the prompt for the agent,
// what starts it (trigger.js), who does it (which agent, with which of its models), the mode, and when an event
// may start it. Built from what the apps declare: the arguments of the chosen events are offered for the prompt.
// It is the element <efex-automation>; whoever holds it opens it and hears "close" when it is left or was saved.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { Api } from "./api.js";
import { Page, say } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { t } from "./texts.js";
import "./trigger.js";

export const DAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"];

const MODES = ["confirm", "auto"];
const AUTO = "auto";
// What starts an automation, as the sheet holds it: one entry for each event and each schedule.
export const triggersOf = (entry) => [...(entry?.on || []).map((on) => ({ on })), ...(entry?.cron || []).map((cron) => ({ cron }))];

// What the sheet holds, as the options of automation-add; nothing while a field that is needed is empty.
function given(sheet, element) {
  const at = (name) => sheet.querySelector(`[name="${name}"]`);
  if (![at("title"), at("prompt")].map((field) => field.check()).every(Boolean)) return null;
  const days = at("days")?.values || DAYS;
  const conditions = (element.editing?.when || []).map(([field, op, value]) => `${field} ${op} ${value}`).join(";") || null;  // conditions are made on the command line and kept
  const triggers = element.triggers.length ? element.triggers : [sheet.querySelector("efex-trigger").pending].filter(Boolean);  // what stands in the fields counts
  const listed = (key, by) => triggers.map((trigger) => trigger[key]).filter(Boolean).join(by) || null;
  return { name: element.editing?.name || null, title: at("title").value, prompt: at("prompt").value, on: listed("on", ","), cron: listed("cron", ";"),
    mode: at("mode").value, days: days.length === DAYS.length ? null : days.join(","),  // every day is the default, not a limit
    from: at("from")?.value || null, to: at("to")?.value || null, queue: Boolean(at("queue")?.checked), paused: Boolean(element.editing?.paused), when: conditions,
    agent: at("agent")?.value || null, model: at("model")?.value || null };  // none named: the agents in turn, each with its own model
}

// On which days, and between which times, an event starts it.
function when(active) {
  const time = (name) => html`<ui-row label=${t(name)}><ui-time optional name=${name} label=${t(name)} .value=${active?.[name] || ""}></ui-time></ui-row>`;
  const days = active?.days?.length ? active.days.map((day) => DAYS[day]) : DAYS;
  return html`<ui-group foot=${t("All days and no time: always active. Outside its times an event starts nothing.")}>
    <ui-row label=${t("Days")}><ui-toggles name="days" label=${t("Days")} .options=${DAYS.map((day) => [day, t(day)])} .values=${days}></ui-toggles></ui-row>
    ${time("from")}${time("to")}</ui-group>`;
}

// Who does it: the agents of this computer in turn, or one of them, then with one of its models.
function driver(sheet) {
  const agent = sheet.agents.find((item) => item.name === sheet.agent);
  const models = (agent?.models || []).map((model) => [model.id, model.id ? model.label : t("Default model")]);
  const kept = models.some(([id]) => id === sheet.editing?.model) ? sheet.editing.model : models[0]?.[0];
  return html`<ui-row label=${t("Driver")}><ui-select name="agent" label=${t("Driver")} .value=${sheet.agent}
      .options=${[[AUTO, t("Automatic")], ...sheet.agents.map((item) => [item.name, item.label])]}
      @change=${(event) => { sheet.agent = event.target.value; }}></ui-select></ui-row>
    ${models.length > 1 ? html`<ui-row label=${t("Model")}><ui-select name="model" label=${t("Model")} .options=${models} .value=${kept}></ui-select></ui-row>` : nothing}`;
}

export class EfexAutomation extends Page {
  // desk: the events the apps declare. apps: the apps of the root, for their icons. open: the sheet is shown. editing: the automation that is changed, none for a new one.
  // agents: the agents installed on this computer, with their models. agent: the one chosen, or "auto".
  // triggers: what starts it, as it stands in the sheet now.
  static properties = { ...Page.properties, desk: { attribute: false }, apps: { attribute: false }, open: { type: Boolean }, editing: { attribute: false },
    agents: { state: true }, agent: { state: true }, triggers: { state: true } };
  static styles = [pageStyles, css`:host { display: contents; }`];  // it lies over the page and takes no place in it

  constructor() {
    super();
    Object.assign(this, { agents: [], agent: AUTO, triggers: [], editing: null });
  }

  // The sheet opens: it begins with what the automation has, and which agents there are is asked once.
  willUpdate(changed) {
    if (!changed.has("open") || !this.open) return;
    Object.assign(this, { triggers: triggersOf(this.editing), agent: this.editing?.agent || AUTO });
  }

  async updated(changed) {
    if (!changed.has("open") || !this.open || this.agents.length || !this.host) return;
    const { agents } = await new Api(this.host.base, this.host.server).get("chat/info").catch(() => ({ agents: [] }));
    this.agents = agents.filter((agent) => agent.available);
  }

  close() {
    this.problem = "";
    say(this, "close");
  }

  async save(sheet) {
    const filled = given(sheet, this);
    if (filled && await this.act("automation-add", [], filled)) this.close();
  }

  // What the prompt may name: when the run began, and what the chosen events carry.
  get usable() {
    const carried = this.triggers.flatMap((trigger) => Object.keys(this.desk.types[trigger.on]?.args || {}));
    return `${t("You can use")}: ${[...new Set(["date", "time", ...carried])].map((arg) => `{${arg}}`).join(" ")}`;
  }

  render() {
    if (!this.open) return nothing;
    const { editing } = this;
    const byEvent = this.triggers.some((trigger) => trigger.on);
    const queue = html`<ui-row label=${t("Queue")} detail=${t("Events that come while the agent works wait and follow one by one.")}><ui-switch name="queue" label=${t("Queue")} ?checked=${editing?.queue}></ui-switch></ui-row>`;
    return html`<ui-sheet open heading=${t(editing ? "Edit automation" : "New automation")} @close=${this.close}>${this.note}
      <ui-group foot=${this.usable}>
        <ui-row label=${t("Name")}><ui-input class="long" name="title" label=${t("Name")} .value=${editing?.title || editing?.name || ""} placeholder=${t("e.g. Morning briefing")} required></ui-input></ui-row>
        <ui-row wide label=${t("Prompt")}><ui-text name="prompt" rows="4" label=${t("Prompt")} .value=${editing?.prompt || ""} placeholder=${t("Task for the agent of the workspace")} required></ui-text></ui-row>
      </ui-group>
      <efex-trigger .desk=${this.desk} .apps=${this.apps} .triggers=${this.triggers} kind=${editing && !this.triggers.length ? "manual" : "schedule"} @triggers=${(event) => { this.triggers = event.detail; }}></efex-trigger>
      <ui-group>${driver(this)}
        <ui-row label=${t("Mode")}><ui-segmented name="mode" label=${t("Mode")} .options=${MODES.map((mode) => [mode, t(mode)])} .value=${editing?.mode || "confirm"}></ui-segmented></ui-row>
        ${byEvent ? queue : nothing}
      </ui-group>${byEvent ? when(editing?.active) : nothing}
      <ui-button slot="start" @click=${this.close}>${t("Cancel")}</ui-button>
      <ui-button slot="end" kind="filled" @click=${(event) => this.save(event.currentTarget.closest("ui-sheet"))}>${t(editing ? "Save" : "Add")}</ui-button>
    </ui-sheet>`;
  }
}

if (!customElements.get("efex-automation")) customElements.define("efex-automation", EfexAutomation);
