// The app "Record": what the apps and the workspace logged, and what the host saw of the apps that nobody would
// see otherwise. A command of an app that broke, an event that was not taken, what a worker printed, a run that
// began and how it ended. Newest first, chosen by app and by how much an entry weighs; an entry that came again
// and again is one line that says how often. Only an administrator reads it: an entry may hold what a
// customer wrote. It is the element <aios-record>, which asks the workspace whenever it comes into sight and
// whenever the workspace says something changed.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { Api } from "./api.js";
import { Page } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { language, t } from "./texts.js";

const LEVELS = [["", "All"], ["info", "Info"], ["warning", "Warnings"], ["error", "Errors"]];
const WEIGHT = { debug: 0, info: 1, warning: 2, error: 3 };
const moment = new Intl.DateTimeFormat(language, { dateStyle: "short", timeStyle: "medium" });
const own = css`
:host { gap: 20px; }
.choose { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.entry { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: 0.82rem/1.45 ui-monospace, "SF Mono", Menlo, monospace; user-select: text; -webkit-user-select: text; }
.mark { width: 8px; height: 8px; border-radius: 50%; background: var(--muted); opacity: 0.5; }
.mark.debug { opacity: 0.25; }
.mark.warning { background: #ff9f0a; opacity: 1; }
.mark.error { background: var(--bad); opacity: 1; }`;

export class AiosRecord extends Page {
  // active: the page is shown. changed: what the workspace last read; another value means look again.
  // held: the entries and what the apps are called. app, level: what is chosen.
  static properties = { ...Page.properties, active: { type: Boolean }, changed: { attribute: false }, held: { state: true },
    app: { state: true }, level: { state: true } };
  static styles = [pageStyles, own];

  constructor() {
    super();
    Object.assign(this, { held: null, app: "", level: "" });
  }

  updated(moved) {
    if (this.active && (moved.has("active") || moved.has("changed"))) this.look();
  }

  async look() {
    this.problem = "";
    this.held = await new Api(this.host.base).get("log").catch((error) => { this.problem = error.message; return this.held; });
  }

  get shown() {
    return this.held.entries.filter((entry) => (!this.app || entry.app === this.app) && WEIGHT[entry.level] >= (WEIGHT[this.level] || 0));
  }

  // One entry: its first line and where it comes from; a longer one opens.
  row(entry) {
    const [first, ...more] = entry.text.split("\n");
    const again = entry.count > 1 ? [`${entry.count}× ${t("since")} ${moment.format(new Date(entry.first))}`] : [];
    const from = [moment.format(new Date(entry.time)), this.held.apps[entry.app] || entry.app, entry.source, ...again].join(" · ");
    const mark = html`<span slot="lead"><i class="mark ${entry.level}" title=${t(entry.level)}></i></span>`;
    if (!more.length && first.length < 140) return html`<ui-row label=${first} detail=${from}>${mark}</ui-row>`;
    return html`<ui-fold label=${first.slice(0, 140)} detail=${from}>${mark}<ui-row wide><p class="entry">${entry.text}</p></ui-row></ui-fold>`;
  }

  get choose() {
    const apps = [["", t("All apps")], ["aios", "aios"], ...Object.entries(this.held.apps)];  // "aios": what the workspace itself did
    return html`<div class="choose"><ui-select label=${t("App")} .value=${this.app} .options=${apps}
        @change=${(event) => { this.app = event.target.value; }}></ui-select>
      <ui-segmented label=${t("Level")} .options=${LEVELS.map(([level, text]) => [level, t(text)])} .value=${this.level}
        @change=${(event) => { this.level = event.target.value; }}></ui-segmented></div>`;
  }

  render() {
    if (!this.held) return html`<h1>${t("Record")}</h1>${this.note}`;
    const { shown } = this;
    return html`<h1>${t("Record")}</h1>${this.choose}
      <ui-group foot=${t("What the apps and the workspace logged, and what the host saw of the apps: commands that broke, events it did not take, runs. What repeats is one entry. The newest 300.")}>
        ${shown.length ? shown.map((entry) => this.row(entry)) : html`<ui-row label=${t("Nothing here.")}></ui-row>`}</ui-group>${this.note}`;
  }
}

if (!customElements.get("aios-record")) customElements.define("aios-record", AiosRecord);
