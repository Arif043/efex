// A question the agent puts to the person instead of asking for permission: each with a few answers to choose
// from, or one in the person's own words. An agent says so in the input of what it asks to run (`questions`);
// the answers go back with the yes, by the text of their question.
import { html, nothing } from "./vendor/lit.js";
import { t } from "./texts.js";

// The questions in the input of a tool, if it asks any: [{ question, header, options: [{ label, description }], multiSelect }].
export function questions(detail) {
  try {
    const asked = JSON.parse(detail || "{}").questions;
    return Array.isArray(asked) && asked.length && asked.every((one) => typeof one?.question === "string") ? asked : null;
  } catch {
    return null;
  }
}

// What the person chose for one question: the answers picked and their own words, in one line.
const said = (picked) => [...picked.labels, picked.own.trim()].filter(Boolean).join(", ");

// The answers as the agent takes them: by the text of the question.
export const answers = (item) => Object.fromEntries(item.questions.map((one, index) => [one.question, said(item.picked[index])]));

function choice(one, picked, option, chat) {
  const on = picked.labels.includes(option.label);
  const pick = () => {
    const others = picked.labels.filter((label) => label !== option.label);
    picked.labels = one.multiSelect ? (on ? others : [...others, option.label]) : [option.label];
    if (!one.multiSelect) picked.own = "";
    chat.requestUpdate();
  };
  return html`<button type="button" class="choice" role=${one.multiSelect ? "checkbox" : "radio"} aria-checked=${on ? "true" : "false"} @click=${pick}>
    <b>${option.label}</b>${option.description ? html`<small>${option.description}</small>` : nothing}</button>`;
}

function asked(one, picked, chat) {
  const own = (event) => {
    picked.own = event.target.value;
    if (!one.multiSelect && picked.own.trim()) picked.labels = [];
    chat.requestUpdate();
  };
  return html`<fieldset role=${one.multiSelect ? "group" : "radiogroup"}><legend>${one.header ? html`<small>${one.header}</small>` : nothing}${one.question}</legend>
    ${(one.options || []).map((option) => choice(one, picked, option, chat))}
    <input type="text" .value=${picked.own} placeholder=${t("Something else")} aria-label=${t("Something else")} @input=${own}></fieldset>`;
}

const ENDED = { no: "skipped", closed: "not answered" };

// Once answered, the questions stay with what was said to each.
function kept(item) {
  return html`${item.questions.map((one, index) => html`<div class="said"><span>${one.question}</span>${item.state === "yes" ? html`<b>${said(item.picked[index])}</b>` : nothing}</div>`)}
    ${ENDED[item.state] ? html`<small>${t(ENDED[item.state])}</small>` : nothing}`;
}

export function form(item, chat) {
  item.picked ||= item.questions.map(() => ({ labels: [], own: "" }));
  if (item.state) return html`<div class="ask">${kept(item)}</div>`;
  const complete = item.picked.every((picked) => said(picked));
  return html`<div class="ask"><div>${t(item.questions.length === 1 ? "The agent has a question:" : "The agent has questions:")}</div>
    ${item.questions.map((one, index) => asked(one, item.picked[index], chat))}
    <div class="row"><button class="primary" ?disabled=${!complete} @click=${() => chat.answer(item, true, answers(item))}>${t("Answer")}</button>
    <button @click=${() => chat.answer(item, false)}>${t("Skip")}</button></div></div>`;
}
