// Setting a new workspace up, in four steps: its name, an assistant that can work, what the business is, and what
// to do first. Every step can be left for later; the app menu then offers to go on (home.js). It is the element
// <efex-setup> at _setup, _setup/assistant, _setup/business and _setup/ready.
import { css, html, nothing } from "../kit/vendor/lit.js";
import { Shelf } from "./notes/shelf.js";
import { Page, say } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { language, t } from "./texts.js";

export const SETUP = { name: "_setup" };
const STEPS = ["", "assistant", "business", "ready"];

// What is asked about the business. label: how the answer is headed in the text every agent reads.
const QUESTIONS = [
  { name: "what", ask: "What does your business do?", label: "What we do", hint: "e.g. A café with its own bakery in Freiburg, open Tuesday to Sunday", rows: 2 },
  { name: "whom", ask: "Who are your customers?", label: "Our customers", hint: "e.g. Regulars from the quarter, and companies that order cakes", rows: 2 },
  { name: "offer", ask: "What do you offer, and at what price?", label: "What we offer", hint: "The most important things are enough. A price list can come as a file below.", rows: 3 },
  { name: "voice", ask: "How do you speak to customers?", label: "How we speak", hint: "e.g. Friendly and short, on first-name terms", rows: 2 },
  { name: "care", ask: "What should the assistant always observe?", label: "Always observe", hint: "e.g. Never promise a delivery date. Discounts only after asking me.", rows: 2 },
];

// The answers as one text; a question that was left empty is left out.
export const composed = (answers, word = t) => QUESTIONS.filter(({ name }) => answers[name]?.trim())
  .map(({ name, label }) => `${word(label)}: ${answers[name].trim()}`).join("\n\n");

const interview = () => (language === "de"
  ? "Lern meinen Betrieb kennen. Lies zuerst, was unter „The business“ in AGENTS.md und im Kontext schon steht. Stell mir dann eine Frage nach der anderen zu dem, was dir noch fehlt: Angebote, Preise, Abläufe, Kontakte. Schreib, was du erfährst, als Notizen in den Kontext."
  : "Get to know my business. First read what stands under “The business” in AGENTS.md and in the context. Then ask me one question at a time about what you still miss: offers, prices, processes, contacts. Write what you learn into the context as notes.");

const own = css`
  :host { gap: 24px; max-width: 560px; padding-block: 12px; --ui-height: 40px; }
  header { display: flex; align-items: center; justify-content: space-between; min-height: 36px; color: var(--muted); font-size: 0.9rem; }
  .bar { display: flex; gap: 6px; }
  .bar i { width: 28px; height: 4px; border-radius: 2px; background: var(--line); }
  .bar i.done { background: var(--accent); }
  h1 + p { margin-top: -14px; color: var(--muted); text-wrap: pretty; }
  h1:focus { outline: none; }
  .questions { display: grid; gap: 18px; }
  .question { display: grid; gap: 6px; }
  .question > span { font-weight: 600; }
  .files { display: grid; gap: 8px; justify-items: start; padding: 16px; border-radius: var(--radius); border: 1.5px dashed var(--line); }
  .files ul { margin: 0; padding-left: 20px; overflow-wrap: anywhere; }
  footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 10px; }
  footer .back { margin-right: auto; }
  .ready { color: var(--accent); font-weight: 600; }
  @media (max-width: 480px) { footer ui-button[kind="filled"] { flex: 1; } }`;

export class EfexSetup extends Page {
  // data: the root and its apps. path: the place in the address. Fires "asked" with a text for the workspace's agent.
  static properties = { ...Page.properties, data: { attribute: false }, path: {}, active: { type: Boolean }, found: { state: true }, busy: { state: true }, answers: { state: true }, text: { state: true }, taken: { state: true } };
  static styles = [pageStyles, own];

  constructor() {
    super();
    Object.assign(this, { path: "", active: false, found: null, busy: false, answers: {}, text: null, taken: [] });
  }

  get step() {
    return Math.max(0, STEPS.indexOf(this.path.split("/")[1] || ""));
  }

  willUpdate(changed) {
    if (changed.has("active") && this.active) this.look();
  }

  // Another step begins at its top, and a screen reader hears its heading.
  updated(changed) {
    if (!changed.has("path") || changed.get("path") === undefined || !this.active) return;
    this.problem = "";
    this.scrollIntoView({ block: "start" });
    this.renderRoot.querySelector("h1")?.focus({ preventScroll: true });
  }

  // What is there already: which assistants can work, and what is written about the business.
  async look() {
    this.busy = true;
    const answer = await this.host.server.fetch(`${this.host.base}api/setup`).catch(() => null);
    const found = await answer?.json().catch(() => null);
    this.busy = false;
    if (!answer?.ok) {
      this.problem = found?.error || t("No connection to the server.");
      return;
    }
    this.found = found;
    if (this.text === null && found.business) this.text = found.business;
  }

  to(step) {
    this.host.go([SETUP.name, STEPS[step]].filter(Boolean).join("/"));
  }

  async named() {
    const title = this.renderRoot.querySelector("ui-input").value.trim();
    if (!title) return void this.renderRoot.querySelector("ui-input").check();
    if (title === this.data.title || await this.act("rename", [], { title })) this.to(1);
  }

  async told() {
    const text = this.text ?? composed(this.answers);
    if (text !== this.found?.business && (text || this.found?.business)) {
      if (!await this.act("business", [], { write: true }, text)) return;
      this.text = text || null;
      this.found = { ...this.found, business: text };
    }
    this.to(3);
  }

  async take(files) {
    this.problem = "";
    this.busy = true;
    const shelf = new Shelf(this.host.base, this.host.server);
    for (const file of files) {
      try {
        this.taken = [...this.taken, await shelf.add(file, file.folder || "")];
      } catch (error) {
        this.problem = `${file.name}: ${error.message}`;
      }
    }
    this.busy = false;
  }

  choose() {
    const input = Object.assign(document.createElement("input"), { type: "file", multiple: true });
    input.addEventListener("change", () => this.take([...input.files]));
    input.click();
  }

  // The setup is over: the app menu offers it no more.
  async finish(then) {
    if (await this.act("setup", [], { done: true })) then();
  }

  get able() {
    return (this.found?.assistants || []).some((one) => one.in_turn && one.installed && one.signed_in !== false);
  }

  foot(next, label = t("Continue")) {
    return html`<footer>${this.step ? html`<ui-button class="back" kind="quiet" @click=${() => this.to(this.step - 1)}>${t("Back")}</ui-button>` : nothing}
      <ui-button kind="filled" ?disabled=${this.busy} @click=${next}>${label}</ui-button></footer>`;
  }

  // A new workspace is called like its folder till somebody names it: that is no name to begin with.
  get called() {
    const { title, root } = this.data;
    return this.data.setup && title === root.split("/").pop() ? "" : title;
  }

  get name() {
    return html`<h1 tabindex="-1">${t("What is your business called?")}</h1><p>${t("Your workspace takes its name. You can change it later in the settings.")}</p>
      <ui-input label=${t("Name")} required placeholder=${t("e.g. Café Morgenrot")} .value=${this.called} @enter=${() => this.named()}></ui-input>${this.note}${this.foot(() => this.named())}`;
  }

  standing(one) {
    if (one.installed && one.signed_in !== false) return html`<ui-row label=${one.label}><span class="ready">${one.signed_in ? t("Ready") : t("Installed")}</span></ui-row>`;
    if (one.installed) return html`<ui-row wide label=${one.label} detail=${t("Not signed in yet. Type this in a terminal of the computer efex runs on:")}><code>${one.sign_in}</code></ui-row>`;
    return html`<ui-row label=${one.label} detail=${t("Not installed")}><a href=${one.get} target="_blank" rel="noopener">${t("How to install")}</a></ui-row>`;
  }

  get assistant() {
    const said = !this.found ? t("Looking for your assistant …") : this.able ? t("Your assistant can start.") : t("Without an assistant you can look at everything, but nobody does the work. One of these is enough.");
    return html`<h1 tabindex="-1">${t("Who does the work?")}</h1><p>${t("efex works with Claude Code or Codex, with your own account.")} <span role="status">${said}</span></p>
      ${this.found ? html`<ui-group>${this.found.assistants.map((one) => this.standing(one))}</ui-group>` : html`<ui-activity label=${said}></ui-activity>`}
      ${this.found && !this.able ? html`<ui-button ?disabled=${this.busy} @click=${() => this.look()}>${t("Look again")}</ui-button>` : nothing}
      ${this.note}${this.foot(() => this.to(2), this.found && !this.able ? t("Continue without") : t("Continue"))}`;
  }

  question({ name, ask, hint, rows }) {
    return html`<div class="question"><span aria-hidden="true">${t(ask)}</span><ui-text label=${t(ask)} placeholder=${t(hint)} rows=${rows} .value=${this.answers[name] || ""}
      @input=${(event) => { this.answers = { ...this.answers, [name]: event.currentTarget.value }; }}></ui-text></div>`;
  }

  get business() {
    const asked = this.text === null ? html`<div class="questions">${QUESTIONS.map((one) => this.question(one))}</div>`
      : html`<ui-text label=${t("Your business")} rows="10" .value=${this.text} @input=${(event) => { this.text = event.currentTarget.value; }}></ui-text>`;
    return html`<h1 tabindex="-1">${t("Tell efex about your business.")}</h1><p>${t("Every app and the assistant read this before they work. A few words are enough; what you leave empty can follow.")}</p>
      ${asked}
      <ui-drop label=${t("Drop to add")} @files=${(event) => this.take(event.currentTarget.files)}><div class="files"><strong>${t("Files that belong to it")}</strong>
        <small>${t("Price lists, contracts, opening hours: the assistant finds them in the context.")}</small>
        ${this.taken.length ? html`<ul role="status">${this.taken.map((name) => html`<li>${name}</li>`)}</ul>` : nothing}
        <ui-button ?disabled=${this.busy} @click=${() => this.choose()}>${t("Choose files")}</ui-button></div></ui-drop>
      ${this.note}${this.foot(() => this.told())}`;
  }

  get ready() {
    const told = Boolean(this.found?.business);
    const home = () => this.finish(() => this.host.go("", { replace: true }));
    const talk = () => this.finish(() => say(this, "asked", interview()));
    const row = (label, good, open, step) => html`<ui-row label=${t(label)}>${good ? html`<span class="ready">${t(good)}</span>` : html`<ui-button kind="quiet" @click=${() => this.to(step)}>${t(open)}</ui-button>`}</ui-row>`;
    return html`<h1 tabindex="-1">${this.able ? t("efex is ready.") : t("Almost ready.")}</h1>
      <p>${this.able ? t("Best begin with a talk: the assistant asks about what it still misses and writes it into the context.") : t("As soon as an assistant is signed in, it can start.")}</p>
      <ui-group>${row("Assistant", this.able && "Ready", "Set up", 1)}${row("Your business", told && "Written", "Tell", 2)}</ui-group>${this.note}
      <footer><ui-button class="back" kind="quiet" @click=${() => this.to(2)}>${t("Back")}</ui-button>
        <ui-button kind=${this.able ? nothing : "filled"} @click=${home}>${t("To the dashboard")}</ui-button>
        ${this.able ? html`<ui-button kind="filled" @click=${talk}>${t("Begin the talk")}</ui-button>` : nothing}</footer>`;
  }

  render() {
    const { step } = this;
    const progress = t("Step {n} of {all}").replace("{n}", step + 1).replace("{all}", STEPS.length);
    return html`<header><div class="bar" role="img" aria-label=${progress}>${STEPS.map((_, at) => html`<i class=${at <= step ? "done" : ""}></i>`)}</div>
      ${step < 3 ? html`<ui-button kind="quiet" @click=${() => this.host.go("", { replace: true })}>${t("Later")}</ui-button>` : nothing}</header>
      ${[this.name, this.assistant, this.business, this.ready][step]}`;
  }
}

if (!customElements.get("efex-setup")) customElements.define("efex-setup", EfexSetup);
