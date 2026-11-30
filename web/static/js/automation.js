// The sheet for a new automation: the event, the prompt for the agent, the mode, and when it is active.
// Built from what the apps declare: choose an event, its arguments are offered for the prompt. It is the element
// <aios-automation>; whoever holds it opens it and hears "close" when it is left or the automation was made.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { named } from "./inbox.js";
import { Page, say } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { t } from "./texts.js";

export const DAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"];

const MODES = ["confirm", "auto"];

// What the sheet holds, by the names of its fields; nothing while the prompt is missing.
function given(sheet) {
  const at = (name) => sheet.querySelector(`[name="${name}"]`);
  if (!at("prompt").check()) return null;
  const days = at("days").values;
  return { on: at("on").value, prompt: at("prompt").value, mode: at("mode").value,
    days: days.length === DAYS.length ? null : days.join(","),  // every day is the default, not a limit
    from: at("from").value || null, to: at("to").value || null, queue: at("queue").checked };
}

function when() {
  const time = (name) => html`<ui-row label=${t(name)}><ui-input type="time" name=${name} label=${t(name)}></ui-input></ui-row>`;
  return html`<ui-group foot=${t("All days and no time: always active. Outside its times an event starts nothing.")}>
    <ui-row label=${t("Days")}><ui-toggles name="days" label=${t("Days")} .options=${DAYS.map((day) => [day, t(day)])} .values=${DAYS}></ui-toggles></ui-row>
    ${time("from")}${time("to")}</ui-group>`;
}

export class AiosAutomation extends Page {
  // desk: the events the apps declare. open: the sheet is shown. chosen: the event the sheet is about.
  static properties = { ...Page.properties, desk: { attribute: false }, open: { type: Boolean }, chosen: { state: true } };
  static styles = [pageStyles, css`:host { display: contents; }`];  // it lies over the page and takes no place in it

  constructor() {
    super();
    this.chosen = "";
  }

  close() {
    this.problem = "";
    say(this, "close");
  }

  async add(sheet) {
    const filled = given(sheet);
    if (filled && await this.act("automation-add", [], filled)) this.close();
  }

  render() {
    if (!this.open) return nothing;
    const { desk } = this;
    const names = Object.keys(desk.types).sort();
    const chosen = this.chosen || names[0];
    const usable = `${t("You can use")}: ${Object.keys(desk.types[chosen]?.args || {}).map((arg) => `{${arg}}`).join(" ")}`;
    return html`<ui-sheet open heading=${t("New automation")} @close=${this.close}>${this.note}
      <ui-group foot=${usable}>
        <ui-row label=${t("Event")}><ui-select name="on" label=${t("Event")} .options=${names.map((name) => [name, named(name, desk)])} .value=${chosen}
          @change=${(event) => { this.chosen = event.target.value; }}></ui-select></ui-row>
        <ui-row wide label=${t("Prompt")}><ui-text name="prompt" rows="4" label=${t("Prompt")} placeholder=${t("Task for the agent of the workspace")} required></ui-text></ui-row>
        <ui-row label=${t("Mode")}><ui-segmented name="mode" label=${t("Mode")} .options=${MODES.map((mode) => [mode, t(mode)])} value="confirm"></ui-segmented></ui-row>
        <ui-row label=${t("Queue")} detail=${t("Events that come while the agent works wait and follow one by one.")}><ui-switch name="queue" label=${t("Queue")}></ui-switch></ui-row>
      </ui-group>${when()}
      <ui-button slot="start" @click=${this.close}>${t("Cancel")}</ui-button>
      <ui-button slot="end" kind="filled" @click=${(event) => this.add(event.currentTarget.closest("ui-sheet"))}>${t("Add")}</ui-button>
    </ui-sheet>`;
  }
}

if (!customElements.get("aios-automation")) customElements.define("aios-automation", AiosAutomation);
