// The app "Backups": copies of what the apps and the workspace itself keep, made on a click and kept in one place of the workspace. Every app
// writes its own copy (its contract names the commands under "backup"); an app that names none is said so here,
// so nobody takes it for saved. An app is brought back to a copy on a yes: what it holds now is replaced.
// At the top it says how safe the data is; the drawings show what the backups are made of and when they were made.
// All of it is built from the widgets of the design system (ui/charts.js, ui/card.js). Only an administrator sees and does this. It is the element <efex-backups>, which asks the workspace for the
// backups whenever it comes into sight.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { Api } from "./api.js";
import { amount, columnsOf, seriesOf, titled } from "./backup-charts.js";
import { OWN, partsOf, series, standing } from "./backup-figures.js";
import { icon } from "./icons.js";
import { when } from "./moments.js";
import { Page } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { locale, t } from "./texts.js";
import { sure } from "../ui/ask.js";
import { calendar } from "../ui/figures.js";

const moment = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
const ago = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
const COLUMNS = 14, WEEKS = 14;  // how far back the drawings look
const LISTED = 5;  // backups in the list till all of them are asked for
const act = (text, run, kind = "", busy = false) => html`<ui-button kind=${kind || nothing} ?disabled=${busy} @click=${run}>${t(text)}</ui-button>`;

const own = css`
  :host { max-width: 880px; }
  ui-card { --ui-gap: 16px; }
  ui-card.state { --ui-pad: 22px; }
  .state { --word: var(--ui-ok); display: flex; flex-wrap: wrap; align-items: center; gap: 16px 20px; }
  .state:is(.none, .old, .part) { --word: var(--ui-warn); }
  .state.failed { --word: var(--ui-bad); }
  .says { flex: 1 1 170px; min-width: 0; display: grid; gap: 4px; }
  .says h2 { margin: 0; font-size: 1.35rem; font-weight: 700; letter-spacing: -0.02em; text-wrap: balance; }
  .says p { color: var(--muted); text-wrap: pretty; }
  .says .word { color: var(--word); font-size: 0.85rem; font-weight: 650; display: inline-flex; align-items: center; gap: 5px; }
  .word svg.icon { width: 1.1em; height: 1.1em; stroke-width: 2.8; }
  .state > ui-button { --ui-height: 44px; --ui-pad: 20px; --ui-radius: 12px; }
  .state ui-progress { flex-basis: 100%; }
  .two { display: grid; gap: 16px; }
  .told { margin: 0; padding: 0; list-style: none; display: grid; gap: 10px; }
  .told li { display: grid; gap: 2px; }
  .told b { font-weight: 600; }
  .told span { color: var(--muted); overflow-wrap: anywhere; }
  .told .bad { color: var(--bad); }
  @media (min-width: 760px) { .two { grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr); } }
  @media (max-width: 480px) { .state > ui-button { flex: 1 1 100%; } ui-card.state { --ui-pad: 16px; } }
  .place { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; }
  .place ui-input { flex: 1 1 220px; }
  small.bad { color: var(--bad); }
  .ends.all { justify-content: center; }
  .piece { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px 14px; padding: 12px var(--ui-pad); min-height: 52px; box-sizing: border-box; }
  .piece + .piece { box-shadow: inset 0 0.5px 0 var(--line); }
  .piece .name { display: flex; justify-content: space-between; gap: 12px; }
  .piece .name span:last-child { color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .piece > div { display: grid; gap: 6px; min-width: 0; }
  .piece .bad { color: var(--bad); }
  .ends { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; padding: 10px var(--ui-pad); box-shadow: inset 0 0.5px 0 var(--line); }`;

export class EfexBackups extends Page {
  // active: the page is shown. open: the id of the backup whose parts are shown. every: the list shows all of them. held: the backups and the apps. notice: what was done last. told: what the apps said about it, as {notes, failed}. busy: a backup is made or brought back.
  static properties = { ...Page.properties, active: { type: Boolean }, held: { state: true }, notice: { state: true }, told: { state: true }, busy: { state: true }, open: { state: true }, every: { state: true } };
  static styles = [pageStyles, own];

  constructor() {
    super();
    Object.assign(this, { held: null, notice: "", told: null, busy: false, open: "", every: false });
  }

  updated(changed) {
    if (changed.has("active") && this.active) this.look();
  }

  get api() {
    return new Api(this.host.base, this.host.server);
  }

  async look() {
    this.held = await this.api.get("backups").catch((error) => { this.problem = error.message; return this.held; });
  }

  // One thing done to the backups, one at a time. said: what to tell the user if it went well.
  async work(path, body, said) {
    Object.assign(this, { problem: "", notice: "", told: null, busy: true });
    const done = await this.api.call(path, body).catch((error) => { this.problem = error.message; return null; });
    this.busy = false;
    await this.look();
    this.notice = done ? said : "";
    this.told = done;
    await this.updateComplete;
    this.renderRoot.querySelector("h1")?.scrollIntoView({ block: "nearest" });  // what came of it stands at the top of the page
  }

  async restore(made, app) {
    const what = app ? app.title : t("every app saved in it");
    const asked = `${t("Restore from this backup?")} ${what}, ${moment.format(new Date(made.made))}`;
    if (!await sure(this, asked, { detail: t("What the app holds now is replaced by the copy."), yes: t("Restore"), no: t("Cancel"), bad: true })) return;
    await this.work("backups/restore", { id: made.id, app: app ? app.name : "" }, "Restored.");
  }

  async restoreWorkspace(made) {
    const asked = `${t("Restore from this backup?")} ${t("Workspace")}, ${moment.format(new Date(made.made))}`;
    const detail = t("The context, inbox, chats, vault, business and automations are replaced by the copy. The apps and the accounts stay as they are.");
    if (await sure(this, asked, { detail, yes: t("Restore"), no: t("Cancel"), bad: true })) await this.work("backups/restore-workspace", { id: made.id }, "Restored.");
  }

  async discard(made) {
    if (await sure(this, `${t("Remove this backup?")} ${moment.format(new Date(made.made))}`, { yes: t("Remove"), no: t("Cancel"), bad: true })) {
      await this.work("backups/remove", { id: made.id }, "Backup removed.");
    }
  }

  // Opens the backup whose column was chosen ("": none), and brings it into sight.
  async choose(id) {
    this.open = id;
    if (this.held.backups.findIndex((made) => made.id === id) >= LISTED) this.every = true;
    await this.updateComplete;
    if (this.open) this.renderRoot.querySelector("ui-fold[open]")?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  // One part of a backup: how much of it that is, or why it is not in it. An app that is gone cannot be brought back.
  piece(made, part, most, slots) {
    const name = titled(part);
    if (part.state !== "saved") {
      const why = part.state === "failed" ? html`<small class="bad">${t("Not saved")}: ${part.error}</small>` : html`<small>${t(part.state === "empty" ? "Holds nothing yet" : "Cannot be saved yet")}</small>`;
      return html`<div class="piece" role="listitem"><div><span>${name}</span>${why}</div></div>`;
    }
    const here = part.name === OWN || this.held.apps.some((app) => app.name === part.name && app.backs);
    const back = () => (part.name === OWN ? this.restoreWorkspace(made) : this.restore(made, part));
    return html`<div class="piece" role="listitem"><div><div class="name"><span>${name}</span><span>${amount(part.bytes)}</span></div>
        <ui-meter aria-hidden="true" .value=${most ? part.bytes / most : 0} .series=${slots.get(part.name) || 0}></ui-meter>
        ${part.name === OWN ? html`<small>${t("Context, inbox, vault, accounts, settings")}</small>` : nothing}${(part.notes || []).map((note) => html`<small>${note}</small>`)}</div>
      ${here ? act("Restore", back, "", this.busy) : html`<small>${t("No longer here")}</small>`}</div>`;
  }

  backup(made, slots) {
    const parts = partsOf(made);
    const saved = parts.filter((part) => part.state === "saved"), failed = parts.filter((part) => part.state === "failed").length;
    const most = Math.max(0, ...saved.map((part) => part.bytes));
    const apps = saved.filter((part) => part.name !== OWN).length;
    const detail = [apps ? `${apps} ${t(apps === 1 ? "app" : "apps")}` : "", saved.length > apps ? t("Workspace") : "", failed ? `${failed} ${t("not saved")}` : ""].filter(Boolean).join(" · ");
    return html`<ui-fold label=${when(made.made)} detail=${detail} meta=${amount(made.bytes)} .open=${made.id === this.open} @toggle=${(event) => { this.open = event.currentTarget.open ? made.id : ""; }}>
      ${made.id === this.open ? html`<div role="list">${parts.map((part) => this.piece(made, part, most, slots))}</div>
        <div class="ends">${act("Remove backup", () => this.discard(made), "bad", this.busy)}${apps > 1 ? act("Restore all apps", () => this.restore(made, null), "", this.busy) : nothing}</div>` : nothing}</ui-fold>`;
  }

  // What the apps said when they were brought back: what they held back, and which of them refused.
  get answers() {
    const named = (name) => this.held.apps.find((app) => app.name === name)?.title || name;
    const lines = [...Object.entries(this.told?.failed || {}).map(([name, why]) => [name, why, "bad"]),
      ...Object.entries(this.told?.notes || {}).flatMap(([name, notes]) => notes.map((note) => [name, note, ""]))];
    return lines.length ? html`<ui-card role="status" heading=${t("Good to know")}><ul class="told">
      ${lines.map(([name, line, kind]) => html`<li><b>${named(name)}</b><span class=${kind}>${kind ? `${t("Not restored")}: ` : ""}${line}</span></li>`)}</ul></ui-card>` : nothing;
  }

  // How safe the data is, in words, and the one thing to do here.
  get state() {
    const { kind, last, days: past, failed, without, saved, all } = standing(this.held);
    const said = {
      none: ["Not saved", "Nothing is saved yet.", t("One click makes a copy of your data.")],
      failed: ["Look here", "The last backup is not complete.", `${t("Not saved")}: ${failed.map(titled).join(", ")}`],
      old: ["Time for a new one", "Your last backup is old.", ""],
      part: ["Partly saved", "Not everything is saved.", ""],
      good: ["Saved", "Your data is saved.", ""],
    }[kind];
    const lately = last ? `${t("Last backup")}: ${past > 1 ? ago.format(-past, "day") : when(last.made)}` : "";
    const missing = without.length ? `${t("Cannot be saved yet")}: ${without.map((app) => app.title).join(", ")}` : "";
    const ring = { good: "ok", failed: "bad" }[kind] || "warn";
    return html`<ui-card class="state"><div class="state ${kind}"><ui-ring kind=${ring} .value=${saved} .total=${all} label=${t("{n} of {all} saved").replace("{n}", saved).replace("{all}", all)}></ui-ring>
      <div class="says"><span class="word">${kind === "good" ? icon("check") : nothing}${t(said[0])}</span><h2>${t(said[1])}</h2>
        ${[said[2], lately, missing].filter(Boolean).map((line) => html`<p>${line}</p>`)}</div>
      ${act(this.busy ? "Working …" : "Back up now", () => this.work("backups/make", {}, "Backup made."), "filled", this.busy)}
      ${this.busy ? html`<ui-progress label=${t("Working …")}></ui-progress>` : nothing}</div></ui-card>`;
  }

  // The drawings, once there is a backup to draw.
  drawings(parts) {
    const { backups } = this.held;
    const made = calendar(backups.map((one) => one.made), WEEKS).flat().filter((day) => day.count).length;
    return html`<div class="two">
      <ui-card heading=${t("Size of your backups")} detail=${t("Choose a column to see what is in it.")}>
        <ui-columns label=${t("Size of your backups")} .columns=${columnsOf(backups.slice(0, COLUMNS).reverse(), parts)} .series=${seriesOf(parts)} .format=${amount} .value=${this.open}
          @change=${(event) => this.choose(event.target.value)}></ui-columns></ui-card>
      <ui-card heading=${t("When backups were made")} detail=${t("The last {n} weeks").replace("{n}", WEEKS)}>
        <ui-days .dates=${backups.map((one) => one.made)} weeks=${WEEKS} none=${t("None")} more=${t("3 or more a day")} empty=${t("no backup")}
          label=${t("Backups on {n} days in the last {weeks} weeks").replace("{n}", made).replace("{weeks}", WEEKS)}></ui-days></ui-card></div>`;
  }

  // When backups are made by themselves, how many stay and where the second copy lies. A change is kept at once.
  async planned(change) {
    const { every, at, keep, to } = { ...this.held.plan, ...change };
    this.problem = "";
    await this.api.call("backups/plan", { every, at, keep, to }).catch((error) => { this.problem = error.message; });
    await this.look();
    if (this.problem) this.renderRoot.querySelector("h1")?.scrollIntoView({ block: "nearest" });
  }

  get plan() {
    const { plan } = this.held;
    const off = plan.every === "off";
    const away = plan.to && !plan.reached ? t("This folder is not there now. Is the disk plugged in? What is missing follows with the next backup.") : "";
    const left = plan.to && plan.reached && plan.missing ? t("Not copied yet: {n}. The next backup brings them along.").replace("{n}", plan.missing) : "";
    return html`<ui-group heading=${t("By itself")} foot=${t("Only backups made by themselves are removed when there are more, never one you made and never the last complete one.")}>
      <ui-row wide label=${t("Make backups")}><ui-segmented label=${t("Make backups")} .options=${[["off", t("Off")], ["day", t("Every day")], ["week", t("Every Sunday")]]} .value=${plan.every}
        @change=${(event) => this.planned({ every: event.target.value })}></ui-segmented></ui-row>
      ${off ? nothing : html`<ui-row label=${t("Time")} detail=${t("If efex does not run then, the backup is made when it starts again.")}><ui-time label=${t("Time")} .value=${plan.at} @change=${(event) => this.planned({ at: event.target.value })}></ui-time></ui-row>
        <ui-row label=${t("Keep the last")}><ui-stepper label=${t("Keep the last")} min="1" max="365" less-label=${t("Fewer")} more-label=${t("More")} .value=${plan.keep} @change=${(event) => this.later({ keep: event.target.value })}></ui-stepper></ui-row>
        <ui-row wide label=${t("Second copy in")} detail=${t("A folder on another disk, as it is called on the computer efex runs on. Left empty: none.")}><form class="place" @submit=${(event) => { event.preventDefault(); this.place(); }}>
          <ui-input name="to" label=${t("Second copy in")} placeholder="/Volumes/Backup" .value=${plan.to} @enter=${() => this.place()}></ui-input>${act("Save", () => this.place(), "", this.busy)}</form>
          ${away ? html`<small class="bad">${away}</small>` : left ? html`<small>${left}</small>` : nothing}</ui-row>`}</ui-group>`;
  }

  place() {
    return this.planned({ to: this.renderRoot.querySelector("ui-input[name=to]").value.trim() });
  }

  // The stepper says every step: only where it comes to rest is kept.
  later(change) {
    clearTimeout(this.waiting);
    this.waiting = setTimeout(() => this.planned(change), 600);
  }

  render() {
    if (!this.held) return html`<h1>${t("Backups")}</h1>${this.note}`;
    const { backups, apps, folder } = this.held;
    const parts = series(backups, apps);
    const slots = new Map(parts.map((part) => [part.name, part.slot]));
    const sum = backups.reduce((all, made) => all + made.bytes, 0);
    return html`<h1>${t("Backups")}</h1>${this.note}${this.notice ? html`<ui-note role="status">${t(this.notice)}</ui-note>` : nothing}${this.answers}${this.state}
      ${this.plan}${backups.length ? html`${this.drawings(parts)}
        <ui-group heading=${`${t("All backups")} · ${backups.length} · ${amount(sum)}`}>${(this.every ? backups : backups.slice(0, LISTED)).map((made) => this.backup(made, slots))}
          ${backups.length > LISTED && !this.every ? html`<div class="ends all">${act("Show all", () => { this.every = true; }, "quiet")}</div>` : nothing}</ui-group>` : nothing}
      <p class="foot">${t(this.held.plan.to ? "The copies lie in the workspace itself, and a second one of each in:" : "The copies lie in the workspace itself. Choose a second place to be safe if this computer is lost.")} <code>${this.held.plan.folder || folder}</code></p>`;
  }
}

if (!customElements.get("efex-backups")) customElements.define("efex-backups", EfexBackups);
