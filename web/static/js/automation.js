// The sheet for a new automation: the event, the prompt for the agent, the mode, and when it is active.
// Built from what the apps declare: choose an event, its arguments are offered for the prompt.
import { html, nothing } from "../kit/vendor/lit.js";
import { named } from "./inbox.js";
import { DAYS } from "./settings.js";
import { t } from "./texts.js";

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

export function automationSheet(shell) {
  if (!shell.sheet) return nothing;
  const { desk } = shell;
  const names = Object.keys(desk.types).sort();
  const chosen = shell.sheetEvent || names[0];
  const close = () => { shell.sheet = false; shell.problem = ""; };
  const add = (event) => {
    const filled = given(event.currentTarget.closest("ui-sheet"));
    if (filled) shell.run("automation-add", [], filled).then((done) => { if (done) close(); });
  };
  const usable = `${t("You can use")}: ${Object.keys(desk.types[chosen]?.args || {}).map((arg) => `{${arg}}`).join(" ")}`;
  return html`<ui-sheet open heading=${t("New automation")} @close=${close}>
    ${shell.problem ? html`<ui-note kind="bad">${shell.problem}</ui-note>` : nothing}
    <ui-group foot=${usable}>
      <ui-row label=${t("Event")}><ui-select name="on" label=${t("Event")} .options=${names.map((name) => [name, named(name, desk)])} .value=${chosen}
        @change=${(event) => { shell.sheetEvent = event.target.value; }}></ui-select></ui-row>
      <ui-row wide label=${t("Prompt")}><ui-text name="prompt" rows="4" label=${t("Prompt")} placeholder=${t("Task for the agent of the workspace")} required></ui-text></ui-row>
      <ui-row label=${t("Mode")}><ui-segmented name="mode" label=${t("Mode")} .options=${MODES.map((mode) => [mode, t(mode)])} value="confirm"></ui-segmented></ui-row>
      <ui-row label=${t("Queue")} detail=${t("Events that come while the agent works wait and follow one by one.")}><ui-switch name="queue" label=${t("Queue")}></ui-switch></ui-row>
    </ui-group>${when()}
    <ui-button slot="start" @click=${close}>${t("Cancel")}</ui-button><ui-button slot="end" kind="filled" @click=${add}>${t("Add")}</ui-button>
  </ui-sheet>`;
}
