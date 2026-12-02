// The sheet for a new automation: what starts it (an event of an app, or the clock: at times of the day or every
// so often), the prompt for the agent, who does it (which agent, with which of its models), the mode, and when
// it is active.
// Built from what the apps declare: choose an event, its arguments are offered for the prompt. It is the element
// <aios-automation>; whoever holds it opens it and hears "close" when it is left or the automation was made.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { Api } from "./api.js";
import { named } from "./inbox.js";
import { Page, say } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { t } from "./texts.js";

export const DAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"];

const MODES = ["confirm", "auto"];
const TRIGGERS = [["event", "Event"], ["schedule", "Schedule"]];
const PLANS = [["times", "At fixed times"], ["every", "Every so often"]];
const UNITS = [["m", "minutes"], ["h", "hours"]];

// What the sheet holds, by the names of its fields; nothing while the prompt is missing.
function given(sheet) {
  const at = (name) => sheet.querySelector(`[name="${name}"]`);
  if (![at("at"), at("prompt")].filter(Boolean).map((field) => field.check()).every(Boolean)) return null;
  const days = at("days").values;
  const distance = at("every") && `${at("every").value}${at("unit").value}`;
  return { on: at("on")?.value || null, at: at("at")?.value || null, every: distance || null,  // an event, or the clock
    prompt: at("prompt").value, mode: at("mode").value,
    days: days.length === DAYS.length ? null : days.join(","),  // every day is the default, not a limit
    from: at("from")?.value || null, to: at("to")?.value || null, queue: Boolean(at("queue")?.checked),
    agent: at("agent")?.value || null, model: at("model")?.value || null };  // none named: the agents in turn, each with its own model
}

// On which days, and between which times: for an event and for a distance. Fixed times of the day need no hours.
function when(hours, foot) {
  const time = (name) => html`<ui-row label=${t(name)}><ui-input type="time" name=${name} label=${t(name)}></ui-input></ui-row>`;
  return html`<ui-group foot=${t(foot)}>
    <ui-row label=${t("Days")}><ui-toggles name="days" label=${t("Days")} .options=${DAYS.map((day) => [day, t(day)])} .values=${DAYS}></ui-toggles></ui-row>
    ${hours ? html`${time("from")}${time("to")}` : nothing}</ui-group>`;
}

// What starts it by the clock: times of the day, or a distance.
function schedule(sheet) {
  const times = html`<ui-row label=${t("Times")}><ui-input name="at" label=${t("Times")} placeholder="08:00, 13:00" required></ui-input></ui-row>`;
  const every = html`<ui-row label=${t("Every")}><ui-input type="number" name="every" label=${t("Every")} value="30" min="1"></ui-input>
    <ui-select name="unit" label=${t("Unit")} .options=${UNITS.map(([unit, words]) => [unit, t(words)])} value="m"></ui-select></ui-row>`;
  return html`<ui-row label=${t("Start")}><ui-segmented label=${t("Start")} .options=${PLANS.map(([plan, words]) => [plan, t(words)])} .value=${sheet.plan}
      @change=${(event) => { sheet.plan = event.target.value; }}></ui-segmented></ui-row>${sheet.plan === "times" ? times : every}`;
}

const AUTO = "auto";

// Who does it: the agents of this computer in turn, or one of them, then with one of its models.
function driver(sheet) {
  const agent = sheet.agents.find((item) => item.name === sheet.agent);
  const models = (agent?.models || []).map((model) => [model.id, model.id ? model.label : t("Default model")]);
  return html`<ui-row label=${t("Driver")}><ui-select name="agent" label=${t("Driver")} .value=${sheet.agent}
      .options=${[[AUTO, t("Automatic")], ...sheet.agents.map((item) => [item.name, item.label])]}
      @change=${(event) => { sheet.agent = event.target.value; }}></ui-select></ui-row>
    ${models.length > 1 ? html`<ui-row label=${t("Model")}><ui-select name="model" label=${t("Model")} .options=${models} .value=${models[0][0]}></ui-select></ui-row>` : nothing}`;
}

export class AiosAutomation extends Page {
  // desk: the events the apps declare. open: the sheet is shown. chosen: the event the sheet is about.
  // agents: the agents installed on this computer, with their models. agent: the one chosen, or "auto".
  // trigger: "event" or "schedule". plan: a schedule of "times" of the day, or one that starts "every" so often.
  static properties = { ...Page.properties, desk: { attribute: false }, open: { type: Boolean }, chosen: { state: true },
    agents: { state: true }, agent: { state: true }, trigger: { state: true }, plan: { state: true } };
  static styles = [pageStyles, css`:host { display: contents; }`];  // it lies over the page and takes no place in it

  constructor() {
    super();
    Object.assign(this, { chosen: "", agents: [], agent: AUTO, trigger: "event", plan: "times" });
  }

  // The sheet opens: which agents there are is asked once.
  async updated(changed) {
    if (!changed.has("open") || !this.open || this.agents.length || !this.host) return;
    const { agents } = await new Api(this.host.base).get("chat/info").catch(() => ({ agents: [] }));
    this.agents = agents.filter((agent) => agent.available);
  }

  close() {
    this.problem = "";
    say(this, "close");
  }

  async add(sheet) {
    const filled = given(sheet);
    if (filled && await this.act("automation-add", [], filled)) this.close();
  }

  // Whether an event starts it. Without an app that declares events only the clock can.
  get byEvent() {
    return this.trigger === "event" && Object.keys(this.desk.types).length > 0;
  }

  // What starts it: the event of an app with what it carries, or the clock.
  get start() {
    const { desk } = this;
    const names = Object.keys(desk.types).sort();
    const chosen = this.chosen || names[0];
    const event = html`<ui-row label=${t("Event")}><ui-select name="on" label=${t("Event")} .options=${names.map((name) => [name, named(name, desk)])} .value=${chosen}
      @change=${(change) => { this.chosen = change.target.value; }}></ui-select></ui-row>`;
    const carried = this.byEvent ? Object.keys(desk.types[chosen]?.args || {}) : ["date", "time"];
    return { rows: this.byEvent ? event : schedule(this), usable: `${t("You can use")}: ${carried.map((arg) => `{${arg}}`).join(" ")}` };
  }

  render() {
    if (!this.open) return nothing;
    const { byEvent } = this;
    const { rows, usable } = this.start;
    const queue = html`<ui-row label=${t("Queue")} detail=${t("Events that come while the agent works wait and follow one by one.")}><ui-switch name="queue" label=${t("Queue")}></ui-switch></ui-row>`;
    const foot = byEvent ? "All days and no time: always active. Outside its times an event starts nothing." : "It starts on these days only. A time that passes while the workspace is not running is not made up for.";
    return html`<ui-sheet open heading=${t("New automation")} @close=${this.close}>${this.note}
      <ui-group foot=${usable}>
        <ui-row label=${t("Trigger")}><ui-segmented label=${t("Trigger")} .options=${TRIGGERS.map(([trigger, words]) => [trigger, t(words)])} .value=${byEvent ? "event" : "schedule"}
          @change=${(event) => { this.trigger = event.target.value; }}></ui-segmented></ui-row>${rows}
        <ui-row wide label=${t("Prompt")}><ui-text name="prompt" rows="4" label=${t("Prompt")} placeholder=${t("Task for the agent of the workspace")} required></ui-text></ui-row>
        ${driver(this)}
        <ui-row label=${t("Mode")}><ui-segmented name="mode" label=${t("Mode")} .options=${MODES.map((mode) => [mode, t(mode)])} value="confirm"></ui-segmented></ui-row>
        ${byEvent ? queue : nothing}
      </ui-group>${when(byEvent || this.plan === "every", foot)}
      <ui-button slot="start" @click=${this.close}>${t("Cancel")}</ui-button>
      <ui-button slot="end" kind="filled" @click=${(event) => this.add(event.currentTarget.closest("ui-sheet"))}>${t("Add")}</ui-button>
    </ui-sheet>`;
  }
}

if (!customElements.get("aios-automation")) customElements.define("aios-automation", AiosAutomation);
