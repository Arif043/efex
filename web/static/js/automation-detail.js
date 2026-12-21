// One automation: whether it is active, what starts it, what it does, and what became of each of its starts.
// From here it is started by hand, paused, changed and removed. A run that was kept as a chat is opened in the
// chat of the workspace's agent, where every step is seen and may be gone on with. It is the element
// <efex-automation-detail>; it says "back", "edit" and "chat" (with the name of the chat) to whoever holds it.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { DAYS, triggersOf } from "./automation.js";
import { icon } from "./icons.js";
import { named } from "./inbox.js";
import { Page, say } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { t } from "./texts.js";
import { sure } from "../ui/ask.js";
import { words } from "./trigger.js";

const own = css`
:host { gap: 20px; }
.back { justify-self: start; }
.acts { display: flex; gap: 10px; flex-wrap: wrap; }
.ran { margin: 0; color: var(--ui-muted); font-size: var(--ui-small); white-space: pre-wrap; overflow-wrap: anywhere; }
.prompt { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }`;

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
  // entry: the automation. desk: its runs, and the events the apps declare.
  static properties = { ...Page.properties, entry: { attribute: false }, desk: { attribute: false } };
  static styles = [pageStyles, own];

  // One start: when, how it ended, what the agent answered; a run that was kept opens as a chat.
  ran(run) {
    const chat = run.chat ? html`<ui-row><ui-button kind="quiet" @click=${() => say(this, "chat", run.chat)}>${t("Open as chat")}</ui-button></ui-row>` : nothing;
    return html`<ui-fold label=${cause(run, this.desk)} detail=${`${run.started.replace("T", " ").slice(5, 16)} · ${t(run.state)}`}>
      <ui-row wide><p class="ran">${run.answer || run.prompt}</p></ui-row>${chat}</ui-fold>`;
  }

  get about() {
    const { entry, desk } = this;
    const by = entry.agent && entry.agent !== "auto" ? [entry.agent, entry.model].filter(Boolean).join(" ") : t("Automatic");
    const starts = triggersOf(entry).map((trigger) => html`<ui-row label=${words(trigger, desk)} detail=${t(trigger.on ? "Event" : "Schedule")}></ui-row>`);
    const how = [t(entry.mode), entry.queue ? t("Queue") : "", active(entry.active)].filter(Boolean).join(" · ");
    return html`<ui-group>
        <ui-row label=${t("Active")} detail=${entry.paused ? t("Paused: it starts nothing.") : nothing}><ui-switch label=${t("Active")} ?checked=${!entry.paused}
          @change=${(event) => this.act(event.target.checked ? "automation-resume" : "automation-pause", [entry.name])}></ui-switch></ui-row>
        <ui-row label=${t("Driver")} detail=${how}>${by}</ui-row></ui-group>
      <ui-group heading=${t("Trigger")}>${starts.length ? starts : html`<ui-row label=${t("Only by hand")}></ui-row>`}</ui-group>
      <ui-group heading=${t("Prompt")}><ui-row wide><p class="prompt">${entry.prompt}</p></ui-row></ui-group>`;
  }

  // The last events of the kinds that start this automation: what came, and whether it started something.
  get events() {
    const { entry, desk } = this;
    const came = desk.events.filter((event) => entry.on.includes(`${event.app}:${event.type}`)).slice(0, 15);
    if (!entry.on.length) return nothing;
    return html`<ui-group heading=${t("Events")} foot=${t("What the apps reported of the kinds that start this automation.")}>
      ${came.length ? came.map((event) => html`<ui-row label=${`${named(`${event.app}:${event.type}`, desk)} · ${event.time.replace("T", " ").slice(5, 16)}`} detail=${carried(event) || nothing}></ui-row>`)
        : html`<ui-row label=${t("None came yet.")}></ui-row>`}</ui-group>`;
  }

  // Not named remove(): that is the element's own, which Lit calls to take the page away when going back.
  async discard() {
    if (await sure(this, t("Remove this automation?"), { yes: t("Remove"), no: t("Cancel"), bad: true }) && await this.act("automation-remove", [this.entry.name])) say(this, "back");
  }

  render() {
    const { entry, desk } = this;
    const runs = desk.runs.filter((run) => run.automation === entry.name).slice(0, 30);
    return html`<ui-button class="back" kind="quiet" @click=${() => say(this, "back")}>${icon("back")}${t("Automations")}</ui-button>
      <h1>${entry.title || entry.name}</h1>${this.note}
      <div class="acts"><ui-button kind="filled" @click=${() => this.act("automation-run", [entry.name])}>${t("Run now")}</ui-button>
        <ui-button @click=${() => say(this, "edit")}>${t("Edit")}</ui-button><ui-button kind="bad" @click=${this.discard}>${t("Remove")}</ui-button></div>
      ${this.about}
      <ui-group heading=${t("History")} foot=${t("Every start of this automation: what the agent answered, and why a start did not happen.")}>
        ${runs.length ? runs.map((run) => this.ran(run)) : html`<ui-row label=${t("It has not started yet.")}></ui-row>`}</ui-group>${this.events}`;
  }
}

if (!customElements.get("efex-automation-detail")) customElements.define("efex-automation-detail", EfexAutomationDetail);
