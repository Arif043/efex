// The app "Automations": the agent of the workspace gets a task when an event of an app comes, by the clock, or
// when a person says so. Here they are listed and added; one that is chosen is shown by itself, with its history
// (automation-detail.js). Below the list: what ran last and what the apps reported. It is the element
// <aios-automations>; a run that is opened as a chat is said to whoever holds it ("chat").
import { css, html, nothing } from "../kit/vendor/lit.js";
import { triggersOf } from "./automation.js";  // also brings the sheet <aios-automation>
import { active, cause } from "./automation-detail.js";
import { icon } from "./icons.js";
import { named } from "./inbox.js";
import { Page } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { t } from "./texts.js";
import { words } from "./trigger.js";

const own = css`
:host { gap: 24px; }
.ran { margin: 0; color: var(--ui-muted); font-size: var(--ui-small); white-space: pre-wrap; overflow-wrap: anywhere; }`;

// What an event carried, and whether it started nothing because the agent was at work.
const carried = (entry) => [...Object.values(JSON.parse(entry.args)).slice(1),
  entry.quiet === 1 ? t("during a run, started nothing") : entry.quiet === 2 ? t("waits for the agent") : ""].filter((part) => part !== "").join(" · ");
const happened = (entry, desk) => html`<ui-row label=${named(`${entry.app}:${entry.type}`, desk)} detail=${carried(entry) || nothing}></ui-row>`;

export class AiosAutomations extends Page {
  // desk: automations, the events the apps declare, runs, events. sheet: the sheet is open, for a new one or to
  // change the chosen one. chosen: the name of the automation that is shown by itself.
  static properties = { ...Page.properties, desk: { attribute: false }, sheet: { state: true }, chosen: { state: true } };
  static styles = [pageStyles, own];

  constructor() {
    super();
    Object.assign(this, { sheet: "", chosen: "" });
  }

  get entry() {
    return this.desk.automations.find((entry) => entry.name === this.chosen);
  }

  // What a run was for: the automation by its name, or the app that had its own agent do something.
  ran(run) {
    const { desk } = this;
    const own = desk.automations.find((entry) => entry.name === run.automation);
    const app = run.automation.includes(":") ? `${desk.apps[run.automation.split(":")[0]] || run.automation} · ${run.event}` : "";
    return html`<ui-fold label=${app || `${own?.title || run.automation} · ${cause(run, desk)}`} detail=${`${run.started.replace("T", " ").slice(5, 16)} · ${t(run.state)}`}>
      <ui-row wide><p class="ran">${run.answer || run.prompt}</p></ui-row></ui-fold>`;
  }

  row(entry) {
    const starts = triggersOf(entry).map((trigger) => words(trigger, this.desk)).join(", ") || t("Only by hand");
    const detail = [starts, entry.paused ? t("paused") : t(entry.mode), active(entry.active)].filter(Boolean).join(" · ");
    return html`<ui-row press label=${entry.title || entry.name} detail=${detail} @click=${() => { this.chosen = entry.name; }}>${icon("chevron")}</ui-row>`;
  }

  get list() {
    const { desk } = this;
    const add = html`<ui-row><ui-button kind="quiet" @click=${() => { this.sheet = "new"; }}>${icon("plus")}${t("New automation")}</ui-button></ui-row>`;
    const none = desk.automations.length ? nothing : html`<ui-row label=${t("No automation yet.")}></ui-row>`;
    return html`<h1>${t("Automation")}</h1>
      <ui-group heading=${t("Automations")} foot=${t("On an event of an app, by the clock or by hand, the agent of the workspace gets a task.")}>
        ${desk.automations.map((entry) => this.row(entry))}${none}${add}</ui-group>
      ${desk.runs.length ? html`<ui-group heading=${t("Runs")}>${desk.runs.slice(0, 15).map((run) => this.ran(run))}</ui-group>` : nothing}
      ${desk.events.length ? html`<ui-group heading=${t("Events")}>${desk.events.map((entry) => happened(entry, desk))}</ui-group>` : nothing}${this.note}`;
  }

  render() {
    const { desk, entry } = this;
    const detail = entry && html`<aios-automation-detail .run=${this.run} .desk=${desk} .entry=${entry}
      @back=${() => { this.chosen = ""; }} @edit=${() => { this.sheet = "edit"; }}></aios-automation-detail>`;
    return html`${detail || this.list}
      <aios-automation .host=${this.host} .desk=${desk} .run=${this.run} .editing=${this.sheet === "edit" ? entry : null} ?open=${Boolean(this.sheet)}
        @close=${() => { this.sheet = ""; }}></aios-automation>`;
  }
}

if (!customElements.get("aios-automations")) customElements.define("aios-automations", AiosAutomations);
