// What starts an automation: its triggers, listed, and the fields to add one more. A trigger is the event of
// an app ({ on }) or a schedule ({ cron }); with none an automation starts only by hand. It is the element
// <aios-trigger>, which fires "triggers" with the new list whenever one is added or taken away. What stands in
// its fields and was not added yet is the trigger of an automation that has none (pending).
import { css, html, nothing } from "../kit/vendor/lit.js";
import { PRESETS, cronOf, described } from "./cron.js";
import { icon } from "./icons.js";
import { named } from "./inbox.js";
import { Page, say } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { t } from "./texts.js";

const KINDS = [["schedule", "Schedule"], ["event", "Event"], ["manual", "By hand"]];
const WEEK = [[1, "mo"], [2, "tu"], [3, "we"], [4, "th"], [5, "fr"], [6, "sa"], [0, "su"]];  // as cron counts the days

// A trigger as people read it: "CRM: Deal won", "Weekdays 09:00".
export const words = (trigger, desk) => (trigger.on ? named(trigger.on, desk) : described(trigger.cron, t));

export class AiosTrigger extends Page {
  // desk: the events the apps declare. triggers: the list. kind: an "event" or a "schedule" is being added, or it
  // is "manual": nothing is. preset: which schedule.
  static properties = { ...Page.properties, desk: { attribute: false }, triggers: { attribute: false }, kind: {}, preset: { state: true } };
  static styles = [pageStyles, css`:host { max-width: none; }`];

  constructor() {
    super();
    Object.assign(this, { triggers: [], kind: "schedule", preset: "daily" });
  }

  get events() {
    return Object.keys(this.desk.types).sort();
  }

  // What the fields say now, as a trigger.
  get chosen() {
    const at = (name) => this.renderRoot.querySelector(`[name="${name}"]`)?.value;
    if (this.kind === "manual") return {};
    if (this.kind === "event") return { on: at("on") };
    return { cron: cronOf({ preset: this.preset, time: at("time"), day: at("day"), custom: at("cron") || "" }) };
  }

  // The trigger in the fields, for an automation whose list is empty; none when it is to start by hand.
  get pending() {
    const { chosen } = this;
    return chosen.on || chosen.cron ? chosen : null;
  }

  add() {
    const { chosen } = this;
    const same = (trigger) => trigger.on === chosen.on && trigger.cron === chosen.cron;
    if ((chosen.on || chosen.cron) && !this.triggers.some(same)) say(this, "triggers", [...this.triggers, chosen]);
  }

  // The fields of a schedule: how often, then at what time, on which day, or the expression itself.
  get schedule() {
    const timed = ["daily", "weekdays", "weekly"].includes(this.preset);
    return html`<ui-row label=${t("Schedule")}><ui-select label=${t("Schedule")} .options=${PRESETS.map((preset) => [preset, t(preset)])} .value=${this.preset}
        @change=${(event) => { this.preset = event.target.value; }}></ui-select>
      ${this.preset === "weekly" ? html`<ui-select name="day" label=${t("Day")} .options=${WEEK.map(([day, short]) => [String(day), t(short)])} value="1"></ui-select>` : nothing}
      ${timed ? html`<ui-input type="time" name="time" label=${t("Time")} value="09:00"></ui-input>` : nothing}
      ${this.preset === "custom" ? html`<ui-input name="cron" label="Cron" placeholder="0 9 * * 1-5"></ui-input>` : nothing}</ui-row>`;
  }

  get fields() {
    const { events } = this;
    const kinds = KINDS.filter(([name]) => name !== "event" || events.length);  // without an app that declares events the clock is left
    const event = html`<ui-row label=${t("Event")}><ui-select name="on" label=${t("Event")} .options=${events.map((name) => [name, named(name, this.desk)])} .value=${events[0]}></ui-select></ui-row>`;
    return html`<ui-row label=${t("Start")}><ui-segmented label=${t("Start")} .options=${kinds.map(([name, text]) => [name, t(text)])} .value=${this.kind}
        @change=${(change) => { this.kind = change.target.value; }}></ui-segmented></ui-row>
      ${this.kind === "manual" ? nothing : html`${this.kind === "event" ? event : this.schedule}
        <ui-row><ui-button kind="quiet" @click=${this.add}>${icon("plus")}${t("Add another trigger")}</ui-button></ui-row>`}`;
  }

  render() {
    const drop = (gone) => say(this, "triggers", this.triggers.filter((trigger) => trigger !== gone));
    const foot = this.preset === "custom" && this.kind === "schedule" ? "Minute, hour, day, month, weekday. Sunday is 0. Example: 0 9 * * 1-5"
      : this.kind === "manual" && !this.triggers.length ? "It starts only when you start it." : "Several triggers may stand side by side.";
    return html`<ui-group heading=${t("Trigger")} foot=${t(foot)}>
      ${this.triggers.map((trigger) => html`<ui-row label=${words(trigger, this.desk)} detail=${trigger.cron && words(trigger, this.desk) !== trigger.cron ? trigger.cron : nothing}>
        <ui-button kind="quiet" @click=${() => drop(trigger)}>${t("Remove")}</ui-button></ui-row>`)}${this.fields}</ui-group>`;
  }
}

if (!customElements.get("aios-trigger")) customElements.define("aios-trigger", AiosTrigger);
