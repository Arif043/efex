// The inbox: what waits for the user. An automation that asks before it runs, a question of an app's
// agent, a notice of what ran. Here a person stays in the loop. Under it stands the last day: what ran while nobody
// looked, what did not get done and where something broke. It is the element <efex-inbox>; it says "chat" and "record"
// to whoever holds it when a run is to be opened as a chat, or the record.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { markdown } from "../kit/markdown.js";
import { tokens } from "./amounts.js";
import { lately } from "./automation-figures.js";
import "./automation-runs.js";
import { Page, say } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { language, t } from "./texts.js";

// An event by the name people read: "Shop: Bestellung bezahlt" instead of shop:order.paid.
export function named(on, desk) {
  const by = { schedule: "Schedule", manual: "By hand" }[(on || "").split(" ")[0]];  // started by the clock or by a person, not by an event
  if (by) return t(by);
  const [app, kind] = (on || "").split(/[: ]/);
  const title = desk.types[`${app}:${kind}`]?.title;
  const words = title && typeof title === "object" ? title[language] || title.en : title;
  return words ? `${desk.apps[app] || app}: ${words}` : on;
}

const said = css`
:host { gap: 14px; }
efex-runs { margin-top: 14px; }
.said { overflow-wrap: anywhere; color: var(--muted); max-height: 40vh; overflow-y: auto; font-size: 0.95rem; }
.said p, .said ul, .said ol { margin: 0 0 0.5em; }
.said ul, .said ol { padding-left: 1.2em; }
.said :last-child { margin-bottom: 0; }
.said strong { color: var(--ink); font-weight: 600; }`;

export class EfexInbox extends Page {
  // desk: what waits, the automations and what the apps declare, as the workspace last read it.
  static properties = { ...Page.properties, desk: { attribute: false } };
  static styles = [pageStyles, said];

  item(entry) {
    const approval = entry.kind === "approval";
    const say = (decision) => (event) => {
      const task = event.currentTarget.closest("ui-card").querySelector("ui-text");
      this.act("answer", [String(entry.id), decision], task && decision === "yes" ? { prompt: task.value } : {});
    };
    const state = entry.payload.state ? ` · ${t(entry.payload.state)}` : "";
    const called = entry.payload.reason && `${t(entry.payload.call)}: ${entry.payload.reason}`;  // a call nobody took
    const started = entry.payload.on && [entry.payload.name, named(entry.payload.on, this.desk)].filter(Boolean).join(" · ");  // which automation, and what started it
    const title = started ? `${started}${state}` : called || entry.title;
    const buttons = entry.kind === "notice" ? html`<ui-button slot="actions" @click=${say("yes")}>${t("Seen")}</ui-button>`
      : html`<ui-button slot="actions" @click=${say("no")}>${t("No")}</ui-button><ui-button slot="actions" kind="filled" @click=${say("yes")}>${t(approval ? "Run it" : "Allow")}</ui-button>`;
    const limit = entry.payload.limit ? html`<small>${t("It runs by itself otherwise. Today the automations reached their limit.")}</small>` : nothing;
    return html`<ui-card heading=${title} meta=${entry.created.slice(11, 16)}>${limit}
      ${approval ? html`<ui-text rows="3" label=${t("Task for the agent")} .value=${entry.payload.prompt || entry.detail}></ui-text>`
        : html`<div class="said">${markdown(entry.detail)}</div>`}${buttons}</ui-card>`;
  }

  // What happened in the last day. Nothing ran and nothing broke: nothing is said.
  get day() {
    const { runs, done, open, tokens: took } = lately(this.desk.runs || []);
    const faults = this.desk.faults || [];
    const said = [done ? `${done} ${t("done")}` : "", open ? `${open} ${t("not done")}` : "", took ? t("{n} tokens").replace("{n}", tokens(took)) : ""].filter(Boolean).join(" · ");
    const broke = faults.map(({ app, count }) => `${this.desk.apps[app] || app} (${count})`).join(", ");
    return html`${runs.length ? html`<efex-runs named listed="5" .heading=${t("Last 24 hours")} .foot=${said} .runs=${runs} .desk=${this.desk}></efex-runs>` : nothing}
      ${faults.length ? html`<ui-group heading=${t("Something broke")} foot=${t("Faults of the last 24 hours, as the record keeps them.")}><ui-row label=${broke}>
        <ui-button @click=${() => say(this, "record")}>${t("Open the record")}</ui-button></ui-row></ui-group>` : nothing}`;
  }

  render() {
    const items = this.desk?.items || [];
    const empty = html`<ui-empty heading=${t("Nothing waits.")} text=${t("An automation that asks first, or an agent that needs a yes, shows up here.")}></ui-empty>`;
    return html`<h1>${t("Inbox")}</h1>${items.length ? items.map((entry) => this.item(entry)) : empty}${this.note}${this.desk ? this.day : nothing}`;
  }
}

if (!customElements.get("efex-inbox")) customElements.define("efex-inbox", EfexInbox);
