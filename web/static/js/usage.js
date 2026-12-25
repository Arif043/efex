// What the agents used up: tokens by day, by app and by automation, and how much the automations may take a day before
// those that run by themselves ask first. It is a view of the app "Activity Monitor" (monitor.js), for an
// administrator. It is the element <efex-usage>, which asks the workspace whenever it comes into sight.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { priced, tokens } from "./amounts.js";
import { Api } from "./api.js";
import { Page } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { locale, t } from "./texts.js";
import { daily, limits, summed } from "./usage-figures.js";

const DAYS = 14;   // columns of the drawing
const NAMED = 4;   // dates under them, at most
const AGENTS = { claude: "Claude Code", codex: "Codex", pi: "Pi" };
const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
const long = new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: "UTC" });
const whole = new Intl.NumberFormat(locale);

const own = css`
  :host { max-width: none; }
  .share { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; padding: 2px 0; }
  .share > div { display: flex; justify-content: space-between; gap: 12px; }
  .share span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .share span:last-child { color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .of { padding: 10px var(--ui-pad); }`;

export class EfexUsage extends Page {
  // active: the view is shown. apps, automations: for the names people know them by. held: what the workspace counted.
  static properties = { ...Page.properties, active: { type: Boolean }, apps: { attribute: false }, automations: { attribute: false }, held: { state: true } };
  static styles = [pageStyles, own];

  constructor() {
    super();
    Object.assign(this, { apps: [], automations: [], held: null });
  }

  updated(changed) {
    if (changed.has("active") && this.active) this.look();
  }

  get api() {
    return new Api(this.host.base, this.host.server);
  }

  async look() {
    this.held = await this.api.get("usage").catch((error) => { this.problem = error.message; return this.held; });
  }

  async limited(limit) {
    this.problem = "";
    await this.api.call("usage/limit", { limit }).catch((error) => { this.problem = error.message; });
    await this.look();
  }

  // The rows of one list, each with how much of the largest it is.
  shares(heading, rows, named, foot = nothing) {
    if (!rows.length) return nothing;
    const most = rows[0].tokens;
    return html`<ui-group heading=${heading} foot=${foot}>${rows.map((row) => html`<div class="of"><div class="share">
      <div><span>${named(row.name)}</span><span>${[tokens(row.tokens), priced(row.usd)].filter(Boolean).join(" · ")}</span></div>
      <ui-meter aria-hidden="true" .value=${most ? row.tokens / most : 0} .series=${1}></ui-meter>
      ${row.runs ? html`<small>${t(row.runs === 1 ? "{n} run" : "{n} runs").replace("{n}", whole.format(row.runs))} · ${t("{n} each").replace("{n}", tokens(row.tokens / row.runs))}</small>` : nothing}</div></div>`)}</ui-group>`;
  }

  get drawing() {
    const shown = daily(this.held.days, this.held.date, DAYS);
    const step = Math.ceil(DAYS / NAMED);
    const columns = shown.map((one, at) => ({ id: one.day, label: (DAYS - 1 - at) % step === 0 ? day.format(new Date(one.day)) : "", title: long.format(new Date(one.day)), values: { tokens: one.tokens } }));
    const all = summed(this.held.days);
    const about = [`${tokens(all.tokens)} ${t("tokens in 30 days")}`, all.usd === null ? "" : t("about {usd}").replace("{usd}", priced(all.usd))].filter(Boolean).join(", ");
    return html`<ui-card heading=${t("Tokens a day")} detail=${about}>
      <ui-columns label=${t("Tokens a day")} .columns=${columns} .series=${[{ name: "tokens", title: t("Tokens") }]} .format=${tokens}></ui-columns></ui-card>`;
  }

  get limit() {
    const { limit, today } = this.held;
    const used = `${t("Used today")}: ${tokens(today)}`;
    return html`<ui-group heading=${t("Limit for automations")} foot=${t("Once the automations used this much on a day, those that run by themselves ask in the inbox first. What you start yourself always runs, and a run that is at work is not cut off.")}>
      <ui-row label=${t("Tokens a day")} detail=${limit && today >= limit ? `${used}. ${t("The limit is reached.")}` : used}><ui-select label=${t("Tokens a day")} .options=${limits(limit).map((count) => [String(count), count ? tokens(count) : t("No limit")])} .value=${String(limit)}
        @change=${(event) => this.limited(event.target.value)}></ui-select></ui-row></ui-group>`;
  }

  render() {
    if (!this.held) return this.note;
    const { days, apps, agents, automations } = this.held;
    const app = (name) => this.apps.find((one) => one.name === name)?.title || (name === "efex" ? t("Agent of the workspace") : name);
    const automation = (name) => this.automations.find((one) => one.name === name)?.title || name;
    const nothingYet = html`<ui-empty heading=${t("Nothing counted yet.")} text=${t("From now on every answer of an agent is counted here.")}></ui-empty>`;
    return html`${this.note}${days.length ? this.drawing : nothingYet}${this.limit}
      ${this.shares(t("By automation"), automations, automation, t("With what the apps did for them."))}
      ${this.shares(t("By app"), apps, app)}${this.shares(t("By agent"), agents, (name) => AGENTS[name] || name)}
      <p class="foot">${t("The amounts in dollars are what Claude Code and Pi reckon by the prices of the API; Codex names none. They are an estimate and no bill: with a subscription you do not pay by the token. Most tokens are read again from a cache, which costs a fraction.")}</p>`;
  }
}

if (!customElements.get("efex-usage")) customElements.define("efex-usage", EfexUsage);
