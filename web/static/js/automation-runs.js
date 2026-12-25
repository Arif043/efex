// The runs of automations as a list that stays short however many there are: the newest few, the rest when all are
// asked for, and only those that did not do their task when that is chosen. A run that did its task stands quiet;
// one that did not, or is at work, carries a tag that says so. A run opens to what the agent answered, cut after
// its first lines, and to the chat it was kept as. It is the element <efex-runs>; it says "chat" (with the name of
// the chat) to whoever holds it.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { markdown } from "../kit/markdown.js";
import { tokens } from "./amounts.js";
import { cause } from "./automation-detail.js";
import { OPEN, seconds } from "./automation-figures.js";
import { dated, lasted, when } from "./moments.js";
import { Page, say } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { TAGS, automationStyles } from "./styles-automation.js";
import { t } from "./texts.js";

const own = css`
:host { max-width: none; }
.run { display: grid; gap: 10px; padding: 12px var(--ui-pad) 14px; user-select: text; -webkit-user-select: text; }
.run ui-button { justify-self: start; }
.ran { color: var(--muted); font-size: 0.92rem; line-height: 1.45; overflow-wrap: anywhere; }
.ran .md > * { margin: 0 0 0.55em; }
.ran .md > :last-child { margin-bottom: 0; }
.ran :is(ul, ol) { padding-left: 1.25em; }
.ran :is(h2, h3, h4) { font-size: 1em; font-weight: 600; color: var(--ink); }
.ran strong { color: var(--ink); font-weight: 600; }
.ran a { color: var(--accent); }
.ran .table { overflow-x: auto; }
.ran table { border-collapse: collapse; }
.ran :is(th, td) { text-align: left; vertical-align: top; padding: 4px 14px 4px 0; box-shadow: inset 0 -0.5px 0 var(--line); }
.ran th { font-weight: 600; color: var(--ink); white-space: nowrap; }
.ran pre { overflow-x: auto; }`;

export class EfexRuns extends Page {
  // runs: the runs, the newest first. desk: the automations and the events the apps declare. heading, foot: the
  // words over and under the list. named: a run is called by its automation, as in a list of the runs of all of
  // them; else by when it began. listed: how many show till all are asked for. only: "open" shows the runs that
  // did not do their task. every: all show. open: the id of the run that is opened.
  static properties = { ...Page.properties, runs: { attribute: false }, desk: { attribute: false }, heading: {}, foot: {}, named: { type: Boolean }, listed: { type: Number },
    only: { state: true }, every: { state: true }, open: { state: true } };
  static styles = [pageStyles, automationStyles, own];

  constructor() {
    super();
    Object.assign(this, { runs: [], heading: "", foot: "", named: false, listed: 6, only: "all", every: false, open: 0 });
  }

  // What became of a run: when it was, how long it took, what the agent answered.
  inside(run) {
    const took = seconds(run);
    const facts = [dated(run.started), took ? `${t("Took")} ${lasted(took)}` : "", run.tokens ? t("{n} tokens").replace("{n}", tokens(run.tokens)) : "", this.named ? "" : cause(run, this.desk)].filter(Boolean).join(" · ");
    const said = run.answer ? html`<ui-more lines="8" more=${t("Show more")} less=${t("Show less")}><div class="ran">${markdown(run.answer)}</div></ui-more>`
      : html`<p class="ran">${t(run.state === "running" ? "The agent is still at work." : "No answer.")}</p>`;
    return html`<div class="run"><small>${facts}</small>${said}
      ${run.chat ? html`<ui-button @click=${() => say(this, "chat", run.chat)}>${t("Open as chat")}</ui-button>` : nothing}</div>`;
  }

  ran(run) {
    const { desk } = this;
    const [app, agent] = run.automation.split(":");  // an app's own run is named "<app>:<agent>"
    const title = agent ? desk.apps[app] || app : desk.automations.find((entry) => entry.name === run.automation)?.title || run.automation;
    const took = seconds(run);
    const detail = agent ? `${t("Own agent of the app")} · ${when(run.started)}` : this.named ? `${cause(run, desk)} · ${when(run.started)}` : cause(run, desk);
    const tag = run.state in TAGS ? html`<ui-tag kind=${TAGS[run.state] || nothing}>${run.state === "running" ? html`<ui-activity></ui-activity>` : nothing}${t(run.state)}</ui-tag>` : nothing;
    return html`<ui-fold detail=${detail} meta=${took ? lasted(took) : nothing} .open=${run.id === this.open} @toggle=${(event) => { this.open = event.currentTarget.open ? run.id : 0; }}>
      <span slot="what" class="name"><span>${this.named ? title : when(run.started)}</span>${tag}</span>${run.id === this.open ? this.inside(run) : nothing}</ui-fold>`;
  }

  render() {
    const { runs } = this;
    const open = runs.filter((run) => OPEN.includes(run.state));
    const shown = this.only === "open" && open.length ? open : runs;
    const listed = this.every ? shown : shown.slice(0, this.listed);
    const choice = open.length ? html`<ui-segmented slot="tools" label=${t("Show")} .options=${[["all", t("All")], ["open", `${t("Not done")} · ${open.length}`]]} .value=${shown === open ? "open" : "all"}
      @change=${(event) => { Object.assign(this, { only: event.target.value, every: false }); }}></ui-segmented>` : nothing;
    return html`<ui-group heading=${runs.length ? `${this.heading} · ${runs.length}` : this.heading} foot=${this.foot || nothing}>${choice}
      ${listed.map((run) => this.ran(run))}${runs.length ? nothing : html`<ui-row label=${t("It has not started yet.")}></ui-row>`}
      ${shown.length > listed.length ? html`<div class="ends"><ui-button kind="quiet" @click=${() => { this.every = true; }}>${t("Show all {n}").replace("{n}", shown.length)}</ui-button></div>` : nothing}</ui-group>`;
  }
}

if (!customElements.get("efex-runs")) customElements.define("efex-runs", EfexRuns);
