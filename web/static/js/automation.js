// The sheet for a new automation: the event, the prompt for the agent, the mode, and when it is active.
// Built from what the apps declare: choose an event, its arguments are offered for the prompt.
import { h, t } from "./dom.js";
import { host } from "./host.js";
import { named, run } from "./inbox.js";

const DAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"];

function fields(desk) {
  const names = Object.keys(desk.types).sort();
  const on = h("select", { id: "on" }, names.map((name) => h("option", { value: name }, named(name, desk))));
  const offered = h("small");
  const offer = () => { offered.textContent = `${t("You can use")}: ${Object.keys(desk.types[on.value]?.args || {}).map((arg) => `{${arg}}`).join(" ")}`; };
  on.addEventListener("change", offer);
  offer();
  const prompt = h("textarea", { id: "prompt", rows: 4, placeholder: t("Task for the agent of the workspace"), required: "" });
  const mode = h("select", { id: "mode" }, h("option", { value: "confirm" }, t("confirm")), h("option", { value: "auto" }, t("auto")));
  const days = DAYS.map((day) => h("label", { class: "day" }, h("input", { type: "checkbox", value: day, checked: "" }), h("span", null, t(day))));
  const from = h("input", { type: "time", "aria-label": t("from") });
  const to = h("input", { type: "time", "aria-label": t("to") });
  return { on, offered, prompt, mode, days, from, to };
}

function given(form) {
  const chosen = form.days.map((label) => label.firstChild).filter((box) => box.checked).map((box) => box.value);
  return { on: form.on.value, prompt: form.prompt.value, mode: form.mode.value,
    days: chosen.length === DAYS.length ? null : chosen.join(","),  // every day is the default, not a limit
    from: form.from.value || null, to: form.to.value || null };
}

export function automationSheet(desk, done) {
  const form = fields(desk);
  const note = h("p", { class: "error", hidden: "" });
  const label = (text, control) => h("label", null, h("span", null, t(text)), control);
  const dialog = h("dialog", { class: "sheet", onclose: () => dialog.remove() });
  const add = (event) => {
    event.preventDefault();
    run("automation-add", [], given(form)).then(() => { dialog.close(); done(); }, (error) => { note.textContent = error.message; note.hidden = false; });
  };
  dialog.append(h("form", { onsubmit: add },
    h("header", null, h("button", { type: "button", class: "quiet", onclick: () => dialog.close() }, t("Cancel")),
      h("b", null, t("New automation")), h("button", { class: "quiet strong" }, t("Add"))),
    note, h("div", { class: "cells" }, label("Event", form.on), label("Prompt", form.prompt), h("p", { class: "foot" }, form.offered), label("Mode", form.mode)),
    h("div", { class: "cells" }, h("div", { class: "cell days" }, form.days), h("div", { class: "cell times" }, t("from"), form.from, t("to"), form.to)),
    h("p", { class: "foot" }, t("All days and no time: always active. Outside its times an event starts nothing."))));
  host.root.append(dialog);
  dialog.showModal();
}
