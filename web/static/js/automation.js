// The sheet for a new automation: the event, the prompt for the agent, the mode, and when it is active.
// Built from what the apps declare: choose an event, its arguments are offered for the prompt.
import { html, nothing } from "../kit/vendor/lit.js";
import { named } from "./inbox.js";
import { DAYS } from "./settings.js";
import { t } from "./texts.js";

function given(form) {
  const days = [...form.querySelectorAll(".day input")].filter((box) => box.checked).map((box) => box.value);
  return { on: form.elements.on.value, prompt: form.elements.prompt.value, mode: form.elements.mode.value,
    days: days.length === DAYS.length ? null : days.join(","),  // every day is the default, not a limit
    from: form.elements.from.value || null, to: form.elements.to.value || null, queue: form.elements.queue.checked };
}

export function automationSheet(shell) {
  if (!shell.sheet) return nothing;
  const { desk } = shell;
  const names = Object.keys(desk.types).sort();
  const chosen = shell.sheetEvent || names[0];
  const close = () => { shell.sheet = false; shell.problem = ""; };
  const add = (event) => {
    event.preventDefault();
    shell.run("automation-add", [], given(event.currentTarget)).then((done) => { if (done) close(); });
  };
  return html`<dialog class="sheet" @close=${close}><form @submit=${add}>
    <header><button type="button" class="quiet" @click=${close}>${t("Cancel")}</button><b>${t("New automation")}</b><button class="quiet strong">${t("Add")}</button></header>
    ${shell.problem ? html`<p class="error">${shell.problem}</p>` : nothing}
    <div class="cells">
      <label><span>${t("Event")}</span><select name="on" @change=${(event) => { shell.sheetEvent = event.target.value; }}>
        ${names.map((name) => html`<option value=${name} ?selected=${name === chosen}>${named(name, desk)}</option>`)}</select></label>
      <label><span>${t("Prompt")}</span><textarea name="prompt" rows="4" placeholder=${t("Task for the agent of the workspace")} required></textarea></label>
      <p class="foot"><small>${t("You can use")}: ${Object.keys(desk.types[chosen]?.args || {}).map((arg) => `{${arg}}`).join(" ")}</small></p>
      <label><span>${t("Mode")}</span><select name="mode"><option value="confirm">${t("confirm")}</option><option value="auto">${t("auto")}</option></select></label>
      <label class="cell"><input type="checkbox" name="queue"><div class="what">${t("Queue")}<small>${t("Events that come while the agent works wait and follow one by one.")}</small></div></label>
    </div>
    <div class="cells">
      <div class="cell days">${DAYS.map((day) => html`<label class="day"><input type="checkbox" value=${day} checked><span>${t(day)}</span></label>`)}</div>
      <div class="cell times">${t("from")}<input type="time" name="from" aria-label=${t("from")}>${t("to")}<input type="time" name="to" aria-label=${t("to")}></div>
    </div>
    <p class="foot">${t("All days and no time: always active. Outside its times an event starts nothing.")}</p>
  </form></dialog>`;
}
