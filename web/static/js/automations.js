// The app "Automations": the agent of the workspace gets a task when an event of an app comes, by the clock, or
// when a person says so. At the top it says how they stand; under it they are listed, each with how its last run
// ended, and the last runs of all of them (automation-runs.js), a few till all are asked for. One that is chosen is
// shown by itself (automation-detail.js). All of it is built from the widgets of the design system. It is the
// element <efex-automations>; a run that is opened as a chat is said to whoever holds it ("chat").
import { html, nothing } from "../kit/vendor/lit.js";
import { triggersOf } from "./automation.js";  // also brings the sheet <efex-automation>
import { active } from "./automation-detail.js";
import { overall, ownRuns, standing } from "./automation-figures.js";
import "./automation-runs.js";
import { icon } from "./icons.js";
import { when } from "./moments.js";
import { Page } from "./page.js";
import { TAGS, automationStyles } from "./styles-automation.js";
import { pageStyles } from "./styles-page.js";
import { t } from "./texts.js";
import { words } from "./trigger.js";

const filled = (text, values) => Object.entries(values).reduce((said, [name, value]) => said.replace(`{${name}}`, value), t(text));

export class EfexAutomations extends Page {
  // desk: automations, the events the apps declare, runs, events. sheet: the sheet is open, for a new one or to
  // change the chosen one. chosen: the name of the automation that is shown by itself.
  static properties = { ...Page.properties, desk: { attribute: false }, apps: { attribute: false }, sheet: { state: true }, chosen: { state: true } };
  static styles = [pageStyles, automationStyles];

  constructor() {
    super();
    Object.assign(this, { sheet: "", chosen: "" });
  }

  get entry() {
    return this.desk.automations.find((entry) => entry.name === this.chosen);
  }

  // One automation: what starts it, and a tag where it is paused, at work, or did not do its task the last time.
  row(entry) {
    const { kind, last, running } = standing(this.desk.runs.filter((run) => run.automation === entry.name));
    const starts = triggersOf(entry).map((trigger) => words(trigger, this.desk)).join(", ") || t("Only by hand");
    const detail = [starts, t(entry.mode), active(entry.active)].filter(Boolean).join(" · ");
    const state = entry.paused ? "paused" : running ? "running" : kind in TAGS ? kind : "";
    const tag = state ? html`<ui-tag kind=${TAGS[state] || nothing}>${state === "running" ? html`<ui-activity></ui-activity>` : nothing}${t(state)}</ui-tag>` : nothing;
    return html`<ui-row press detail=${detail} @click=${() => { this.chosen = entry.name; }}><span slot="what" class="name"><span>${entry.title || entry.name}</span>${tag}</span>
      ${last ? html`<small class="last">${when(last.started)}</small>` : nothing}${icon("chevron")}</ui-row>`;
  }

  // How the automations stand, in words, with a ring of how many of the last runs did their task.
  get state() {
    const { desk } = this;
    const { kind, last, done, all, troubled, running, paused } = overall(desk.automations, desk.runs);
    const named = (entry) => entry.title || entry.name;
    const said = {
      none: ["No runs yet", "Nothing ran yet.", t("A run shows here as soon as an automation started.")],
      good: ["All done", "Everything runs.", ""],
      held: ["Look here", troubled.length === 1 ? "One automation needs a look." : "{n} automations need a look.", `${t("Not done the last time")}: ${troubled.map(named).join(", ")}`],
    };
    const [word, head, line] = said[kind] || said.held;
    const count = [filled(desk.automations.length === 1 ? "1 automation" : "{n} automations", { n: desk.automations.length }), paused ? filled("{n} paused", { n: paused }) : ""].filter(Boolean).join(" · ");
    const lately = last ? `${t("Last run")}: ${when(last.started)}` : "";
    const works = running ? html`<p><ui-activity></ui-activity> ${t("Running now")}: ${named(desk.automations.find((entry) => entry.name === running.automation) || { name: running.automation })}</p>` : nothing;
    return html`<ui-card class="state"><div class="state ${kind}">
      <ui-ring kind=${{ good: "ok", failed: "bad" }[kind] || "warn"} .value=${done} .total=${all} label=${filled("{n} of the last {all} runs done", { n: done, all })}></ui-ring>
      <div class="says"><span class="word">${kind === "good" ? icon("check") : nothing}${t(word)}</span><h2>${filled(head, { n: troubled.length })}</h2>
        ${works}${[line, all ? filled("{n} of the last {all} runs done", { n: done, all }) : "", [count, lately].filter(Boolean).join(" · ")].filter(Boolean).map((text) => html`<p>${text}</p>`)}</div></div></ui-card>`;
  }

  get list() {
    const { desk } = this;
    const add = html`<ui-button kind="filled" @click=${() => { this.sheet = "new"; }}>${icon("plus")}${t("New automation")}</ui-button>`;
    const about = t("On an event of an app, by the clock or by hand, the agent of the workspace gets a task.");
    if (!desk.automations.length) return html`<h1>${t("Automation")}</h1>${this.note}<ui-empty heading=${t("No automation yet.")} text=${about}>${add}</ui-empty>`;
    const runs = ownRuns(desk.runs);
    return html`<div class="head"><h1>${t("Automation")}</h1>${add}</div>${this.note}${this.state}
      <ui-group heading=${`${t("Automations")} · ${desk.automations.length}`} foot=${about}>${desk.automations.map((entry) => this.row(entry))}</ui-group>
      ${runs.length ? html`<efex-runs named heading=${t("Last runs")} .runs=${runs} .desk=${desk} listed="5"></efex-runs>` : nothing}`;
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
