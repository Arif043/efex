// One automation: how it stands, whether it is active, what starts it, what it does, and what became of each of
// its starts. The page stays short however long the prompt is and however often it ran: the prompt is cut after
// its first lines until it is asked for, and the history (automation-runs.js) shows the newest starts, the rest
// when all are asked for. From here it is started by hand, paused, changed and removed. A run that was kept as a
// chat is opened in the chat of the workspace's agent, where every step is seen and may be gone on with. It is the
// element <efex-automation-detail>; it says "back", "edit" and "chat" (with the name of the chat) to whoever holds it.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { DAYS, triggersOf } from "./automation.js";
import { standing } from "./automation-figures.js";
import "./automation-runs.js";
import { icon } from "./icons.js";
import { named } from "./inbox.js";
import { when } from "./moments.js";
import { Page, say } from "./page.js";
import { automationStyles } from "./styles-automation.js";
import { pageStyles } from "./styles-page.js";
import { language, t } from "./texts.js";
import { sure } from "../ui/ask.js";
import { words } from "./trigger.js";

const LISTED = 5;  // events in the list till all of them are asked for
const number = new Intl.NumberFormat(language);
const filled = (text, values) => Object.entries(values).reduce((said, [name, value]) => said.replace(`{${name}}`, value), t(text));

const own = css`
.back { justify-self: start; }
.prompt { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.45; user-select: text; -webkit-user-select: text; }
.starts { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
.last { justify-self: start; }`;

// "Mo, Di · 08:00–18:00", nothing for an automation that is always active.
export function active(window) {
  const days = (window?.days || []).map((day) => t(DAYS[day])).join(", ");
  return [days, window?.from ? `${window.from}–${window.to}` : ""].filter(Boolean).join(" · ");
}

// What a run was started by, with the word for one that came late: its time had passed while nobody looked.
export const cause = (run, desk) => `${named(run.event, desk)}${run.event.endsWith(" late") ? ` · ${t("made up for")}` : ""}`;

// What an event carried, and whether it started nothing because the agent was at work.
const carried = (event) => [...Object.values(JSON.parse(event.args)).slice(1).map((value) => String(value).slice(0, 120)),
  event.quiet === 1 ? t("during a run, started nothing") : event.quiet === 2 ? t("waits for the agent") : ""].filter((part) => part !== "").join(" · ");

export class EfexAutomationDetail extends Page {
  // entry: the automation. desk: its runs, and the events the apps declare. every: all events of its kinds show.
  static properties = { ...Page.properties, entry: { attribute: false }, desk: { attribute: false }, every: { state: true } };
  static styles = [pageStyles, automationStyles, own];

  constructor() {
    super();
    this.every = false;
  }

  get runs() {
    return this.desk.runs.filter((run) => run.automation === this.entry.name);
  }

  // How it stands, in words, with a ring of how many of its last runs did their task.
  get state() {
    const { entry } = this;
    const { kind, last, done, all, running } = standing(this.runs);
    const head = { none: "It has not started yet.", good: "Done the last time.", held: "Not done the last time.", failed: "Failed the last time.", stopped: "Stopped the last time." }[kind];
    const word = entry.paused ? "Paused" : "Active";
    const look = entry.paused ? "paused" : kind;
    const lines = [entry.paused ? t("Paused: it starts nothing.") : "", last ? `${t("Last run")}: ${when(last.started)}` : "", all ? filled("{n} of the last {all} runs done", { n: done, all }) : ""];
    return html`<ui-card class="state"><div class="state ${look}">
      <ui-ring kind=${{ good: "ok", failed: "bad", none: "ok" }[kind] || "warn"} .value=${done} .total=${all} label=${filled("{n} of the last {all} runs done", { n: done, all })}></ui-ring>
      <div class="says"><span class="word">${!entry.paused && kind === "good" ? icon("check") : nothing}${t(word)}</span><h2>${t(head)}</h2>
        ${running ? html`<p><ui-activity></ui-activity> ${t("Running now")}</p>` : nothing}${lines.filter(Boolean).map((line) => html`<p>${line}</p>`)}</div></div></ui-card>`;
  }

  // Whether it is active, what starts it, how and by whom it is done: one row each.
  get about() {
    const { entry, desk } = this;
    const by = entry.agent && entry.agent !== "auto" ? [entry.agent, entry.model].filter(Boolean).join(" ") : t("Automatic");
    const starts = triggersOf(entry).map((trigger) => html`<ui-tag>${words(trigger, desk)}</ui-tag>`);
    const how = [entry.queue ? t("Queue") : "", active(entry.active)].filter(Boolean).join(" · ");
    return html`<ui-group>
        <ui-row label=${t("Active")}><ui-switch label=${t("Active")} ?checked=${!entry.paused}
          @change=${(event) => this.act(event.target.checked ? "automation-resume" : "automation-pause", [entry.name])}></ui-switch></ui-row>
        <ui-row label=${t("Trigger")}><span class="starts">${starts.length ? starts : t("Only by hand")}</span></ui-row>
        <ui-row label=${t("Mode")} detail=${how || nothing}>${t(entry.mode)}</ui-row>
        <ui-row label=${t("Driver")}>${by}</ui-row></ui-group>
      <ui-card heading=${t("Prompt")} detail=${filled("{n} characters", { n: number.format(entry.prompt.length) })}>
        <ui-more more=${t("Show more")} less=${t("Show less")}><p class="prompt">${entry.prompt}</p></ui-more></ui-card>`;
  }

  // The last events of the kinds that start this automation: what came, and whether it started something.
  get events() {
    const { entry, desk } = this;
    const came = desk.events.filter((event) => entry.on.includes(`${event.app}:${event.type}`));
    const listed = this.every ? came : came.slice(0, LISTED);
    if (!entry.on.length) return nothing;
    return html`<ui-group heading=${came.length ? `${t("Events")} · ${came.length}` : t("Events")} foot=${t("What the apps reported of the kinds that start this automation.")}>
      ${listed.map((event) => html`<ui-row label=${named(`${event.app}:${event.type}`, desk)} detail=${carried(event) || nothing}><small>${when(event.time)}</small></ui-row>`)}
      ${came.length ? nothing : html`<ui-row label=${t("None came yet.")}></ui-row>`}
      ${came.length > listed.length ? html`<div class="ends"><ui-button kind="quiet" @click=${() => { this.every = true; }}>${filled("Show all {n}", { n: came.length })}</ui-button></div>` : nothing}</ui-group>`;
  }

  // Not named remove(): that is the element's own, which Lit calls to take the page away when going back.
  async discard() {
    if (await sure(this, t("Remove this automation?"), { yes: t("Remove"), no: t("Cancel"), bad: true }) && await this.act("automation-remove", [this.entry.name])) say(this, "back");
  }

  render() {
    const { entry, desk } = this;
    return html`<ui-button class="back" kind="quiet" @click=${() => say(this, "back")}>${icon("back")}${t("Automations")}</ui-button>
      <div class="head"><h1>${entry.title || entry.name}</h1><div class="acts"><ui-button kind="filled" @click=${() => this.act("automation-run", [entry.name])}>${t("Run now")}</ui-button>
        <ui-button @click=${() => say(this, "edit")}>${t("Edit")}</ui-button></div></div>${this.note}
      ${this.state}${this.about}
      <efex-runs heading=${t("History")} foot=${t("Every start of this automation: what the agent answered, and why a start did not happen.")} .runs=${this.runs} .desk=${desk} listed="6"></efex-runs>
      ${this.events}<ui-button class="last" kind="bad" @click=${this.discard}>${t("Remove automation")}</ui-button>`;
  }
}

if (!customElements.get("efex-automation-detail")) customElements.define("efex-automation-detail", EfexAutomationDetail);
