// The app "Automations": the agent of the workspace gets a task when an event of an app comes, by the clock, or
// when a person says so. Here they are listed and added; one that is chosen is shown by itself, with its history
// (automation-detail.js). Below the list: what the automations ran last. It is the element
// <efex-automations>; a run that is opened as a chat is said to whoever holds it ("chat").
import { css, html, nothing } from "../kit/vendor/lit.js";
import { triggersOf } from "./automation.js";  // also brings the sheet <efex-automation>
import { active, cause } from "./automation-detail.js";
import { icon } from "./icons.js";
import { Page } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { t } from "./texts.js";
import { words } from "./trigger.js";

const own = css`
:host { gap: 24px; }
.ran { margin: 0; color: var(--ui-muted); font-size: var(--ui-small); white-space: pre-wrap; overflow-wrap: anywhere; }`;

export class EfexAutomations extends Page {
  // desk: automations, the events the apps declare, runs, events. sheet: the sheet is open, for a new one or to
  // change the chosen one. chosen: the name of the automation that is shown by itself.
  static properties = { ...Page.properties, desk: { attribute: false }, apps: { attribute: false }, sheet: { state: true }, chosen: { state: true } };
  static styles = [pageStyles, own];

  constructor() {
    super();
    Object.assign(this, { sheet: "", chosen: "" });
  }

  get entry() {
    return this.desk.automations.find((entry) => entry.name === this.chosen);
  }

  // A run of an automation, by the name people gave it. What an app had its own agent do stands with the app.
  ran(run) {
    const { desk } = this;
    const own = desk.automations.find((entry) => entry.name === run.automation);
    return html`<ui-fold label=${`${own?.title || run.automation} · ${cause(run, desk)}`} detail=${`${run.started.replace("T", " ").slice(5, 16)} · ${t(run.state)}`}>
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
    const runs = desk.runs.filter((run) => !run.automation.includes(":")).slice(0, 15);
    const none = desk.automations.length ? nothing : html`<ui-row label=${t("No automation yet.")}></ui-row>`;
    return html`<h1>${t("Automation")}</h1>
      <ui-group heading=${t("Automations")} foot=${t("On an event of an app, by the clock or by hand, the agent of the workspace gets a task.")}>
        ${desk.automations.map((entry) => this.row(entry))}${none}${add}</ui-group>
      ${runs.length ? html`<ui-group heading=${t("Runs")}>${runs.map((run) => this.ran(run))}</ui-group>` : nothing}${this.note}`;
  }

  render() {
    const { desk, entry } = this;
    const detail = entry && html`<efex-automation-detail .run=${this.run} .desk=${desk} .entry=${entry}
      @back=${() => { this.chosen = ""; }} @edit=${() => { this.sheet = "edit"; }}></efex-automation-detail>`;
    return html`${detail || this.list}
      <efex-automation .host=${this.host} .desk=${desk} .apps=${this.apps} .run=${this.run} .editing=${this.sheet === "edit" ? entry : null} ?open=${Boolean(this.sheet)}
        @close=${() => { this.sheet = ""; }}></efex-automation>`;
  }
}

if (!customElements.get("efex-automations")) customElements.define("efex-automations", EfexAutomations);
