// What a tile of an app offers beyond opening it: a second app of the same kind beside it (clone), another
// name and purpose, and taking it out. Whoever has two apps of a kind says what each is for: the agent of the
// workspace chooses by that. It is the element <aios-app-actions>: the menu, and the sheet of what was chosen.
import { html, nothing } from "../kit/vendor/lit.js";
import { Page, say } from "./page.js";
import { menuStyles } from "./styles-menu.js";
import { pageStyles } from "./styles-page.js";
import { language, t } from "./texts.js";

const ACTS = [["clone", "Clone"], ["describe", "Name and purpose"], ["remove", "Remove"]];
const HEADS = Object.fromEntries(ACTS);

const field = (sheet, name) => sheet.querySelector(`[name="${name}"]`);
const asked = (question, name) => (typeof question.title === "object" ? question.title[language] || question.title.en : question.title) || name;

// What the skill asks before it makes an empty store, e.g. which template: one choice each.
function setup(app) {
  const questions = Object.entries(app.setup || {});
  if (!questions.length) return nothing;
  return html`<ui-group>${questions.map(([name, question]) => html`<ui-row label=${asked(question, name)}>
    <ui-select name=${`setup-${name}`} label=${asked(question, name)} .options=${question.choices.map((choice) => [choice, choice])} .value=${question.choices[0]}></ui-select></ui-row>`)}</ui-group>`;
}

function cloneFields(app) {
  return html`<ui-group foot=${t("The agent decides by this sentence which of the apps it takes.")}>
      <ui-row label=${t("Name")}><ui-input class="long" name="title" label=${t("Name")} placeholder=${`${app.kind} …`} required></ui-input></ui-row>
      <ui-row wide label=${t("What is this app for?")}><ui-text name="purpose" rows="2" label=${t("What is this app for?")} required></ui-text></ui-row>
    </ui-group>
    <ui-group heading=${t("And what is “{app}” for from now on?").replace("{app}", app.title)}>
      <ui-row wide><ui-text name="original" rows="2" label=${t("What it is for")} .value=${app.purpose || ""} required></ui-text></ui-row>
    </ui-group>${setup(app)}`;
}

function describeFields(app) {
  return html`<ui-group foot=${t("The agent decides by this sentence which of the apps it takes.")}>
    <ui-row label=${t("Name")}><ui-input class="long" name="title" label=${t("Name")} .value=${app.title} required></ui-input></ui-row>
    <ui-row wide label=${t("What is this app for?")}><ui-text name="purpose" rows="2" label=${t("What is this app for?")} .value=${app.purpose || ""}></ui-text></ui-row>
  </ui-group>`;
}

// What the sheet holds as the options of its command; null while something required is missing.
function given(sheet, kind, app) {
  const names = kind === "clone" ? ["title", "purpose", "original"] : kind === "describe" ? ["title"] : [];
  if (!names.every((name) => field(sheet, name).check())) return null;
  if (kind === "remove") return {};
  const said = { title: field(sheet, "title").value.trim(), purpose: field(sheet, "purpose").value.trim() };
  if (kind === "describe") return said;
  const answers = Object.fromEntries(Object.keys(app.setup || {}).map((name) => [name, field(sheet, `setup-${name}`).value]));
  return { ...said, "original-purpose": field(sheet, "original").value.trim(), setup: JSON.stringify(answers) };
}

export class AiosAppActions extends Page {
  static properties = { ...Page.properties, menu: { state: true }, edit: { state: true } };
  static styles = [pageStyles, menuStyles];

  constructor() {
    super();
    Object.assign(this, { menu: null, edit: null });
  }

  // Opens the menu of an app at its tile, or where the pointer is. The keyboard is in the menu at once.
  open(app, tile, event) {
    event?.preventDefault();
    const box = tile.getBoundingClientRect();
    const at = event?.clientX ? { x: event.clientX, y: event.clientY } : { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    this.menu = { app, x: Math.min(at.x, innerWidth - 230), y: Math.min(at.y, innerHeight - 160) };
    this.updateComplete.then(() => this.renderRoot.querySelector(".menu button")?.focus());
  }

  keyed(event) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const items = [...event.currentTarget.querySelectorAll("button")];
    if (event.key === "Escape") this.menu = null;
    if (step) items[(items.indexOf(event.target) + step + items.length) % items.length].focus();
  }

  get list() {
    const { menu } = this;
    const close = () => { this.menu = null; };
    const choose = (kind) => { Object.assign(this, { menu: null, problem: "", edit: { kind, app: menu.app } }); };
    return html`<div class="menu-back" @click=${close} @contextmenu=${(event) => { event.preventDefault(); close(); }} @keydown=${this.keyed}>
      <div class="menu" role="menu" aria-label=${menu.app.title} style="left:${menu.x}px;top:${menu.y}px" @click=${(event) => event.stopPropagation()}>
        ${ACTS.map(([kind, label]) => html`<button role="menuitem" class=${kind === "remove" ? "bad" : ""} @click=${() => choose(kind)}>${t(label)}</button>`)}
      </div></div>`;
  }

  async done(sheet) {
    const { kind, app } = this.edit;
    const options = given(sheet, kind, app);
    if (!options || !await this.act(kind, [app.name], options)) return;
    if (kind === "remove") say(this, "removed", app.name);
    this.edit = null;
  }

  get sheet() {
    const { kind, app } = this.edit;
    const close = () => { this.edit = null; this.problem = ""; };
    const body = kind === "clone" ? cloneFields(app) : kind === "describe" ? describeFields(app)
      : html`<p class="foot">${t("The app leaves the workspace. Its folder and its data stay where they are:")} <code>${app.workdir}</code></p>`;
    return html`<ui-sheet open heading=${`${t(HEADS[kind])}: ${app.title}`} @close=${close}>${this.note}${body}
      <ui-button slot="start" @click=${close}>${t("Cancel")}</ui-button>
      <ui-button slot="end" kind=${kind === "remove" ? "bad" : "filled"} @click=${(event) => this.done(event.currentTarget.closest("ui-sheet"))}>${t(kind === "describe" ? "Save" : HEADS[kind])}</ui-button>
    </ui-sheet>`;
  }

  render() {
    return html`${this.menu ? this.list : nothing}${this.edit ? this.sheet : nothing}`;
  }
}

if (!customElements.get("aios-app-actions")) customElements.define("aios-app-actions", AiosAppActions);
