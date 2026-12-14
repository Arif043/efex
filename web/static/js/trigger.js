// What starts an automation: its triggers, listed, and the fields to add one more. A trigger is the event of
// an app ({ on }) or a schedule ({ cron }); with none an automation starts only by hand. It is the element
// <aios-trigger>, which fires "triggers" with the new list whenever one is added or taken away. What stands in
// its fields and was not added yet is the trigger of an automation that has none (pending). An event is chosen in
// a sheet of its own: first the apps that declare events, then the events of the one tapped.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { PRESETS, cronOf, described } from "./cron.js";
import { appIcon, icon } from "./icons.js";
import { named } from "./inbox.js";
import { Page, say } from "./page.js";
import { iconStyles, pageStyles } from "./styles-page.js";
import { t } from "./texts.js";

const KINDS = [["schedule", "Schedule"], ["event", "Event"], ["manual", "By hand"]];
const WEEK = [[1, "mo"], [2, "tu"], [3, "we"], [4, "th"], [5, "fr"], [6, "sa"], [0, "su"]];  // as cron counts the days

// A trigger as people read it: "Shop: Order paid", "Weekdays 09:00".
export const words = (trigger, desk) => (trigger.on ? named(trigger.on, desk) : described(trigger.cron, t));

export class AiosTrigger extends Page {
  // desk: the events the apps declare. apps: the apps of the root, for their icons. triggers: the list. kind: an "event" or a "schedule" is being added, or it
  // is "manual": nothing is. preset: which schedule. event: the event in the fields. picking: the sheet that
  // chooses it is open, on the list of apps ("apps") or on the events of one app (its name).
  static properties = { ...Page.properties, desk: { attribute: false }, apps: { attribute: false }, triggers: { attribute: false }, kind: {}, preset: { state: true },
    event: { state: true }, picking: { state: true } };
  static styles = [pageStyles, iconStyles, css`:host { max-width: none; }
    .chosen { color: var(--ui-muted); text-align: right; }
    .mark { width: 18px; color: var(--ui-accent); display: inline-flex; }`];

  constructor() {
    super();
    Object.assign(this, { apps: [], triggers: [], kind: "schedule", preset: "daily", event: "", picking: null });
  }

  get events() {
    return Object.keys(this.desk.types).sort();
  }

  // The apps that declare events, by their names, each with its events.
  get declaring() {
    const by = new Map();
    for (const name of this.events) {
      const app = name.split(":")[0];
      by.set(app, [...(by.get(app) || []), name]);
    }
    return [...by].map(([app, events]) => ({ app, title: this.desk.apps[app] || app, events })).sort((one, other) => one.title.localeCompare(other.title));
  }

  // The words of an event without its app: "Order paid".
  short(name) {
    const [app] = name.split(":");
    const whole = named(name, this.desk);
    const prefix = `${this.desk.apps[app] || app}: `;
    return whole.startsWith(prefix) ? whole.slice(prefix.length) : whole;
  }

  get current() {
    return this.events.includes(this.event) ? this.event : this.events[0];
  }

  // The sheet opens on the app of the event chosen now, from where the apps are one step back; with one app
  // there is no list of apps.
  pick() {
    this.picking = this.current?.split(":")[0] || "apps";
  }

  take(name) {
    Object.assign(this, { event: name, picking: null });
  }

  get picker() {
    if (!this.picking) return nothing;
    const { declaring: apps, current } = this;
    const look = (item) => this.apps?.find((app) => app.name === item.app) || { name: item.app, title: item.title };  // without its entry: its first letter
    const app = apps.find((item) => item.app === this.picking);
    const leave = (event) => { event.stopPropagation(); this.picking = null; };  // the sheet of the automation stays open
    const list = app ? html`<ui-group heading=${app.title}>${app.events.map((name) => html`<ui-row press label=${this.short(name)} @click=${() => this.take(name)}>
        <span class="mark">${name === current ? icon("check") : nothing}</span></ui-row>`)}</ui-group>`
      : html`<ui-group>${apps.map((item) => html`<ui-row press label=${item.title} detail=${`${item.events.length} ${t(item.events.length === 1 ? "event" : "events")}`}
        @click=${() => { this.picking = item.app; }}><span slot="lead">${appIcon(look(item), "small")}</span>${icon("chevron")}</ui-row>`)}</ui-group>`;
    const back = app && apps.length > 1 ? html`<ui-button slot="start" @click=${() => { this.picking = "apps"; }}>${icon("back")}${t("Apps")}</ui-button>`
      : html`<ui-button slot="start" @click=${leave}>${t("Cancel")}</ui-button>`;
    return html`<ui-sheet open narrow heading=${t(app ? "Event" : "Choose an app")} @close=${leave}>${list}${back}</ui-sheet>`;
  }

  // What the fields say now, as a trigger.
  get chosen() {
    const at = (name) => this.renderRoot.querySelector(`[name="${name}"]`)?.value;
    if (this.kind === "manual") return {};
    if (this.kind === "event") return { on: this.current };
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
      ${timed ? html`<ui-time name="time" label=${t("Time")} value="09:00"></ui-time>` : nothing}
      ${this.preset === "custom" ? html`<ui-input name="cron" label="Cron" placeholder="0 9 * * 1-5"></ui-input>` : nothing}</ui-row>`;
  }

  get fields() {
    const { events } = this;
    const kinds = KINDS.filter(([name]) => name !== "event" || events.length);  // without an app that declares events the clock is left
    const event = html`<ui-row press label=${t("Event")} @click=${this.pick}><span class="chosen">${named(this.current, this.desk)}</span>${icon("chevron")}</ui-row>${this.picker}`;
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
