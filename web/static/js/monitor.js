// The app "Activity Monitor": what the apps keep running in the background, as the activity monitor of a Mac shows
// the processes of a computer. The command an app keeps running beside the workspace (its worker), the agents that
// answer or wait for the next message, the runs an app ordered: each is a row with what it takes of the processor
// and of the memory, and can be ended; a worker is started again. At the top stands what all of it takes together.
// The processes lie with the host, not with the workspace: the page asks the host itself (processes.js), every few
// seconds while it is in sight, since what a process takes changes without anything telling of it. Only an
// administrator sees and does this. A second view shows what the agents used up (usage.js). It is the element
// <efex-monitor>.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { amount } from "./backup-charts.js";
import { appIcon, picture } from "./icons.js";
import { AGENT, HOST, WORKER, actionsOf, named, rowsOf, totals, waiting } from "./monitor-figures.js";
import { lasted, when } from "./moments.js";
import { Page } from "./page.js";
import { Processes } from "./processes.js";
import { iconStyles, pageStyles } from "./styles-page.js";
import { locale, t } from "./texts.js";
import "./usage.js";
import { sure } from "../ui/ask.js";

const EVERY_MS = 3000;  // how often the page looks while it is in sight
const SAID_MS = 5000;   // how long it says what was done
const percent = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat(locale);
const filled = (text, values) => Object.entries(values).reduce((said, [name, value]) => said.replace(`{${name}}`, value), text);
// How much of the table a window has room for: below 700 pixels the process with its buttons under its name and
// what it takes in one column, the memory under the processor; below 1040 how it stands and its figures in columns
// of their own, its app and its process number under its name; above that every column.
const narrow = matchMedia("(max-width: 700px)");
const middling = matchMedia("(max-width: 1040px)");
// How a row stands, as a tag: its words and its kind.
const STATES = { running: ["Running", "accent"], answering: ["Answering", "accent"], idle: ["Waiting", ""], stopped: ["Stopped", "warn"], ended: ["Ended", "bad"] };
const ACTS = { restart: ["Restart", ""], stop: ["Stop", "bad"], start: ["Start again", ""], end: ["End", "bad"] };

const own = css`
  :host { max-width: 1080px; }
  :host > ui-segmented { justify-self: start; }
  ui-card.sum { --ui-pad: 22px; }
  .figures { display: grid; grid-template-columns: repeat(auto-fit, minmax(128px, 1fr)); gap: 18px 28px; }
  .figure { display: grid; gap: 4px; align-content: start; min-width: 0; }
  .figure > span { color: var(--muted); font-size: 0.85rem; font-weight: 600; }
  .figure b { font-size: 1.7rem; font-weight: 700; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; line-height: 1.15; }
  .figure small { text-wrap: pretty; }
  .figure ui-meter { margin: 4px 0 2px; }
  .proc { display: grid; gap: 1px; min-width: 140px; }
  .proc b { font-weight: 600; overflow-wrap: break-word; }
  .proc small { overflow-wrap: anywhere; }
  .proc code { color: var(--muted); }
  .of { display: flex; align-items: center; gap: 8px; min-width: 110px; }
  .of > span:not(.app-icon) { max-width: 24ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .of .app-icon.small { width: 22px; border-radius: 5px; flex-shrink: 0; }
  .acts { display: flex; gap: 2px; margin-inline-start: -10px; white-space: nowrap; }
  ui-table td { vertical-align: middle; }
  ui-table td.num { white-space: nowrap; min-width: 0; }
  .proc .acts { margin-top: 4px; }
  .took { display: grid; gap: 1px; }
  @media (max-width: 700px) {
    .proc { min-width: 0; }
    .acts { flex-wrap: wrap; }
    ui-table td { vertical-align: top; }
  }
  ui-table ui-button { --ui-height: 28px; --ui-pad: 10px; }
  ui-tag ui-activity { margin-right: 4px; vertical-align: -0.15em; }
  .waits { margin: 0; padding: 0 16px; color: var(--muted); font-size: 0.82rem; }`;

export class EfexMonitor extends Page {
  // active: the page is shown. view: "processes" or "usage". apps: the apps of the workspace, for their names and pictures. workspace: what the
  // workspace is called. held: what the host said runs. lost: why it could not be asked. notice: what was done last.
  // busy: something is being stopped or started. slim: the window is narrow, so the table shows the process and its
  // figures only. tight: it has no room for every column, so the app and the process number stand under the name.
  static properties = { ...Page.properties, active: { type: Boolean }, apps: { attribute: false }, automations: { attribute: false }, workspace: {}, view: { state: true }, held: { state: true },
    lost: { state: true }, notice: { state: true }, busy: { state: true }, slim: { state: true }, tight: { state: true } };
  static styles = [pageStyles, iconStyles, own];

  constructor() {
    super();
    Object.assign(this, { apps: [], automations: [], view: "processes", workspace: "", held: null, lost: "", notice: "", busy: false, slim: narrow.matches, tight: middling.matches, timer: 0, asked: 0 });
    this.sized = () => Object.assign(this, { slim: narrow.matches, tight: middling.matches });
  }

  connectedCallback() {
    super.connectedCallback();
    for (const width of [narrow, middling]) width.addEventListener("change", this.sized);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    for (const width of [narrow, middling]) width.removeEventListener("change", this.sized);
    this.rest();
  }

  updated(changed) {
    if (!changed.has("active") && !changed.has("view")) return;
    if (this.active && this.view === "processes") this.watch();
    else this.rest();
  }

  get processes() {
    return new Processes(this.host.server);
  }

  // Looks now and from then on every few seconds, while the page is shown and its window is in sight.
  watch() {
    this.rest();
    this.look();
    this.timer = setInterval(() => { if (document.visibilityState === "visible" && !this.busy) this.look(); }, EVERY_MS);
  }

  rest() {
    clearInterval(this.timer);
    this.timer = 0;
  }

  // Only the answer to the latest look counts: one that comes late shows nothing older.
  async look() {
    const asked = this.asked += 1;
    const held = await this.processes.listed().catch((error) => { if (asked === this.asked) this.lost = error.message; return null; });
    if (held && asked === this.asked) Object.assign(this, { held, lost: "" });
  }

  // One thing done to a process, one at a time. said: what to tell the user if it went well.
  async manage(work, said) {
    Object.assign(this, { problem: "", notice: "", busy: true });
    const done = await work().then(() => true, (error) => { this.problem = error.message; return false; });
    await this.look();
    Object.assign(this, { busy: false, notice: done ? said : "" });
    clearTimeout(this.fading);
    this.fading = setTimeout(() => { this.notice = ""; }, SAID_MS);
  }

  // The app a row belongs to, as its tile shows it. The workspace's own are those of its agent.
  appOf(row) {
    if (row.kind === HOST) return { name: "_", title: "efex", picture: picture("apps") };
    if (!row.app.prefix) return { name: "_agent", title: this.workspace || t("Workspace"), picture: picture("agent") };
    return this.apps.find((app) => app.name === row.app.name) || { name: row.app.name, title: typeof row.app.title === "string" ? row.app.title : row.app.name };
  }

  // What a row is called and what it does, in words.
  worded(row) {
    if (row.kind === HOST) return [t("efex itself"), t("Serves the workspace and starts everything listed here.")];
    if (row.kind === WORKER) return [`${t("Background service")} · ${row.name}`, html`<code>${row.command}</code>`];
    const who = row.helper ? `${row.label} · ${row.helper}` : row.label;
    const does = row.run ? filled(t("Works on the run {id}"), { id: row.run }) : row.state === "answering" ? t("Answers in a chat") : t("Waits for the next message");
    return [row.model ? `${who} · ${row.model}` : who, does];
  }

  // What a button of a row does. What cannot be taken back at once is asked first, with the process named.
  async press(row, action) {
    const [name] = this.worded(row);
    const app = this.appOf(row).title;
    const processes = this.processes;
    if (action === "start") return this.manage(() => processes.start(named(row)), "Started.");
    if (action === "restart") {
      const asked = filled(t("Restart the background service {name} of {app}?"), { name: row.name, app });
      if (!await sure(this, asked, { detail: t("It is ended and started anew. What it was doing at this moment is lost."), yes: t("Restart"), no: t("Cancel") })) return null;
      return this.manage(() => processes.start(named(row)), "Started.");
    }
    if (action === "stop") {
      const asked = filled(t("Stop the background service {name} of {app}?"), { name: row.name, app });
      const detail = t("The app no longer hears what it waits for, such as new messages, until the service is started again.");
      if (!await sure(this, asked, { detail, yes: t("Stop"), no: t("Cancel"), bad: true })) return null;
      return this.manage(() => processes.stop(named(row)), "Stopped.");
    }
    const detail = row.run ? t("The run ends here and is reported to its app as failed.")
      : row.state === "answering" ? t("Its answer ends here. The conversation goes on with the next message.")
        : t("It only waits. The conversation goes on with the next message, with a new process.");
    if (row.state === "answering" && !await sure(this, filled(t("End {agent} of {app}?"), { agent: name, app }), { detail, yes: t("End"), no: t("Cancel"), bad: true })) return null;
    return this.manage(() => processes.stop(named(row)), "Ended.");
  }

  // The cells of one row, each with what it is sorted by.
  cells(row, now) {
    const [name, does] = this.worded(row);
    const app = this.appOf(row);
    const [words, kind] = STATES[row.state] || [row.state, ""];
    const said = row.state === "ended" ? `${t(words)} (${row.code})` : t(words);
    const tag = html`<ui-tag kind=${kind || nothing}>${row.state === "answering" ? html`<ui-activity></ui-activity>` : nothing}${said}</ui-tag>`;
    const of = html`<span class="of">${appIcon(app, "small")}<span title=${app.title}>${app.title}</span></span>`;
    const acts = html`<div class="acts">${actionsOf(row).map((action) => html`<ui-button kind=${ACTS[action][1] || "quiet"} ?disabled=${this.busy}
      @click=${() => this.press(row, action)}>${t(ACTS[action][0])}</ui-button>`)}</div>`;
    const cpu = { show: row.cpu === undefined ? "–" : `${percent.format(row.cpu)} %`, by: row.cpu ?? -1 };
    const memory = { show: row.memory === undefined ? "–" : amount(row.memory), by: row.memory ?? -1 };
    const what = (more, under = nothing) => ({ show: html`<div class="proc"><b>${name}</b><small>${more}</small>${under}</div>`, by: `${name} ${app.title}` });
    if (this.slim) return [what(html`${app.title} · ${said}`, acts), { show: html`<div class="took"><span>${cpu.show}</span><small>${memory.show}</small></div>`, by: cpu.by }];
    const state = { show: tag, by: t(words) };
    if (this.tight) {  // the app stands under the name, where the window has no room for a column of its own
      const about = row.kind === HOST ? does : html`${app.title} · ${does}`;
      return [what(row.pid ? html`${about} · ${t("PID")} ${row.pid}` : about), state, cpu, memory, acts];
    }
    const since = row.began ? { show: lasted(Math.max(0, Math.round(now - row.began))), by: now - row.began } : { show: "–", by: -1 };
    return [what(does), { show: of, by: app.title }, state, cpu, memory, { show: row.pid ?? "–", by: row.pid ?? 0 }, since, acts];
  }

  get columns() {
    const figures = [{ label: t("CPU"), num: true }, { label: t("Memory"), num: true }];
    if (this.slim) return [{ label: t("Process") }, figures[0]];
    if (this.tight) return [{ label: t("Process") }, { label: t("State") }, ...figures, { label: t("Manage") }];
    return [{ label: t("Process") }, { label: t("App") }, { label: t("State") }, ...figures, { label: t("PID"), num: true }, { label: t("Running for"), num: true }, { label: t("Manage") }];
  }

  // What all of it takes together: of the processor, of the memory, how many processes, and since when efex runs.
  sum(now) {
    const { held } = this;
    const all = totals(held);
    const none = held.measured ? "" : "–";
    const figure = (label, value, about, more = nothing) => html`<div class="figure"><span>${t(label)}</span><b>${value}</b>${more}<small>${about}</small></div>`;
    return html`<ui-card class="sum"><div class="figures">
      ${figure("Processor", none || `${percent.format(all.cpu)} %`, filled(t("100 % is one of {n} cores"), { n: held.cores }),
    html`<ui-meter aria-hidden="true" .value=${all.share} .series=${1}></ui-meter>`)}
      ${figure("Memory", none || amount(all.memory), t("efex and everything it started"))}
      ${figure("Processes", none || whole.format(all.processes), filled(t("{n} of them for the apps"), { n: whole.format(all.background) }))}
      ${figure("Running for", lasted(Math.max(0, Math.round(now - held.host.began))), `${t("since")} ${when(held.host.began * 1000)}`)}
    </div></ui-card>`;
  }

  get head() {
    return html`<h1>${t("Activity Monitor")}</h1><ui-segmented label=${t("Show")} .options=${[["processes", t("Processes")], ["usage", t("Usage")]]} .value=${this.view}
      @change=${(event) => { this.view = event.target.value; }}></ui-segmented>`;
  }

  render() {
    if (this.view === "usage") return html`${this.head}<efex-usage .host=${this.host} .apps=${this.apps} .automations=${this.automations} ?active=${this.active}></efex-usage>`;
    const lost = this.lost ? html`<ui-note kind="bad">${this.lost}</ui-note>` : nothing;
    if (!this.held) return html`${this.head}${lost}`;
    const now = Date.now() / 1000;
    const rows = rowsOf(this.held);
    const waits = waiting(this.held).map((app) => `${this.appOf({ kind: AGENT, app: { prefix: `apps/${app.name}`, name: app.name, title: app.title } }).title} ${app.waiting}`);
    return html`${this.head}${lost}${this.note}${this.notice ? html`<ui-note role="status">${t(this.notice)}</ui-note>` : nothing}
      ${this.held.measured ? nothing : html`<ui-note>${t("This computer does not say what its processes take. They are listed without figures.")}</ui-note>`}
      ${this.sum(now)}
      <ui-table sortable label=${t("Processes")} .columns=${this.columns} .rows=${rows.map((row) => this.cells(row, now))}></ui-table>
      ${rows.length > 1 ? nothing : html`<p class="waits">${t("No app keeps anything running right now.")}</p>`}
      ${waits.length ? html`<p class="waits">${t("Runs that wait for an agent of their app")}: ${waits.join(", ")}</p>` : nothing}
      <p class="foot">${t("What the apps keep running in the background: their services, and their agents while they answer or wait for the next message. A process counts with everything it started. An agent that waits ends by itself after a while. Looked at every 3 seconds.")}</p>`;
  }
}

if (!customElements.get("efex-monitor")) customElements.define("efex-monitor", EfexMonitor);
