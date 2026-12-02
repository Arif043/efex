// The app "Automations": on an event of an app the workspace's agent gets a task. Here they are listed, added
// and removed, with what they did (runs) and what the apps reported (events). It is the element
// <aios-automations>.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { DAYS } from "./automation.js";  // also brings the sheet <aios-automation>
import { icon } from "./icons.js";
import { named } from "./inbox.js";
import { Page } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { t } from "./texts.js";

const own = css`
:host { gap: 24px; }
.ran { margin: 0; color: var(--ui-muted); font-size: var(--ui-small); white-space: pre-wrap; overflow-wrap: anywhere; }`;

// "Mo, Di · 08:00–18:00", nothing for an automation that is always active.
function active(window) {
  const days = (window?.days || []).map((day) => t(DAYS[day])).join(", ");
  return [days, window?.from ? `${window.from}–${window.to}` : ""].filter(Boolean).join(" · ");
}

// What a run was for: the event that started the workspace's agent, or the app that had its own agent do something.
const cause = (entry, desk) => entry.automation.includes(":") ? `${desk.apps[entry.automation.split(":")[0]] || entry.automation} · ${entry.event}` : named(entry.event, desk);
const ran = (entry, desk) => html`<ui-fold label=${cause(entry, desk)} detail=${`${entry.started.replace("T", " ").slice(5, 16)} · ${t(entry.state)}`}>
  <ui-row wide><p class="ran">${entry.answer || entry.prompt}</p></ui-row></ui-fold>`;
// What an event carried, and whether it started nothing because the agent was at work.
const carried = (entry) => [...Object.values(JSON.parse(entry.args)).slice(1),
  entry.quiet === 1 ? t("during a run, started nothing") : entry.quiet === 2 ? t("waits for the agent") : ""].filter((part) => part !== "").join(" · ");
const happened = (entry, desk) => html`<ui-row label=${named(`${entry.app}:${entry.type}`, desk)} detail=${carried(entry) || nothing}></ui-row>`;

export class AiosAutomations extends Page {
  // desk: automations, the events the apps declare, runs, events. adding: the sheet for a new automation is open.
  static properties = { ...Page.properties, desk: { attribute: false }, adding: { state: true } };
  static styles = [pageStyles, own];

  constructor() {
    super();
    this.adding = false;
  }

  // What starts it: the event by the name people read, or its schedule.
  trigger(entry) {
    if (!entry.at) return named(entry.on, this.desk);
    return `${t("Schedule")}: ${entry.at.every ? `${t("every")} ${entry.at.every} min` : entry.at.times.join(", ")}`;
  }

  row(entry) {
    const by = entry.agent && entry.agent !== "auto" ? [entry.agent, entry.model].filter(Boolean).join(" ") : "";  // none named: the agents in turn
    const detail = [t(entry.mode), by, entry.queue ? t("Queue") : "", active(entry.active)].filter(Boolean).join(" · ");
    return html`<ui-row label=${this.trigger(entry)} detail=${detail}>
      <ui-button kind="bad" @click=${() => this.act("automation-remove", [entry.name])}>${t("Remove")}</ui-button></ui-row>`;
  }

  get list() {
    const { desk } = this;
    const add = html`<ui-row><ui-button kind="quiet" @click=${() => { this.adding = true; }}>${icon("plus")}${t("New automation")}</ui-button></ui-row>`;
    const none = desk.automations.length ? nothing : html`<ui-row label=${t("No automation yet.")}></ui-row>`;
    return html`<ui-group heading=${t("Automations")} foot=${t("On an event of an app, or by the clock, the agent of the workspace gets a task.")}>
      ${desk.automations.map((entry) => this.row(entry))}${none}${add}</ui-group>`;
  }

  render() {
    const { desk } = this;
    return html`<h1>${t("Automation")}</h1>${this.list}
      ${desk.runs.length ? html`<ui-group heading=${t("Runs")}>${desk.runs.map((entry) => ran(entry, desk))}</ui-group>` : nothing}
      ${desk.events.length ? html`<ui-group heading=${t("Events")}>${desk.events.map((entry) => happened(entry, desk))}</ui-group>` : nothing}${this.note}
      <aios-automation .host=${this.host} .desk=${desk} .run=${this.run} ?open=${this.adding} @close=${() => { this.adding = false; }}></aios-automation>`;
  }
}

if (!customElements.get("aios-automations")) customElements.define("aios-automations", AiosAutomations);
