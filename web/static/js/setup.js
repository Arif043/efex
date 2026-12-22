// Setting a new workspace up, in three steps: its name, an assistant that can work, and a talk in which that
// assistant asks what the business is (references/onboarding.md tells it how). Every step can be left for later; the
// app menu then offers to go on (home.js). It is the element <efex-setup> at _setup, _setup/assistant and _setup/talk.
// At _setup/business stands what was written about the business, to be read and changed by hand (settings.js).
import { logo, logoStyles } from "../kit/logos.js";
import { css, html, nothing } from "../kit/vendor/lit.js";
import { icon } from "./icons.js";
import { Page, say } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { language, t } from "./texts.js";

export const SETUP = { name: "_setup" };
const STEPS = ["", "assistant", "talk"];
const BUSINESS = "business";

// The first message of the talk. How the agent leads it stands in its instructions, not here.
const opening = () => (language === "de" ? "Lern meinen Betrieb kennen: Stell mir deine Fragen, eine nach der anderen." : "Get to know my business: ask me your questions, one at a time.");

const own = css`
  :host { gap: 24px; max-width: 560px; padding-block: 12px; --ui-height: 40px; }
  header { display: flex; align-items: center; justify-content: space-between; min-height: 36px; color: var(--muted); font-size: 0.9rem; }
  .bar { display: flex; gap: 6px; }
  .bar i { width: 28px; height: 4px; border-radius: 2px; background: var(--line); }
  .bar i.done { background: var(--accent); }
  h1 + p { margin-top: -14px; color: var(--muted); text-wrap: pretty; }
  h1:focus { outline: none; }
  footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 10px; }
  footer .back { margin-right: auto; }
  /* One assistant: its mark, its name with what is known of it, and at the right how it stands. */
  .one { --good: light-dark(#1a7431, #4cd964); --warn: light-dark(#a04a00, #ffb057); display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 4px 14px; padding: 14px 16px; }
  .one + .one { box-shadow: inset 0 0.5px 0 var(--line); }
  .mark { display: grid; place-items: center; width: 44px; aspect-ratio: 1; border-radius: 11px; background: var(--sunk); font-size: 1.5rem; color: var(--ink); }
  .mark .logo { margin: 0; vertical-align: 0; }
  .who { display: grid; gap: 2px; min-width: 0; }
  .who strong { font-weight: 600; }
  .stands { display: inline-flex; align-items: center; gap: 5px; font-size: 0.85rem; font-weight: 600; color: var(--muted); }
  .stands svg.icon { width: 1.15em; height: 1.15em; stroke-width: 2.6; }
  .ready .stands { color: var(--good); }
  .signed-out .stands { color: var(--warn); }
  .missing .logo { filter: grayscale(1); opacity: 0.55; }
  .again { justify-self: start; margin-block: -12px; }
  .todo { grid-column: 2 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 8px; }
  .todo code { flex: 1 1 180px; padding: 9px 12px; border-radius: 9px; background: var(--sunk); }
  .todo small { flex-basis: 100%; }
  @media (max-width: 480px) { footer ui-button[kind="filled"] { flex: 1; } }`;

export class EfexSetup extends Page {
  // data: the root and its apps. path: the place in the address. Fires "asked" with a text the workspace's agent is to answer.
  static properties = { ...Page.properties, data: { attribute: false }, path: {}, active: { type: Boolean }, found: { state: true }, busy: { state: true }, text: { state: true }, copied: { state: true } };
  static styles = [pageStyles, logoStyles, own];

  constructor() {
    super();
    Object.assign(this, { path: "", active: false, found: null, busy: false, text: "", copied: "" });
  }

  get step() {
    return Math.max(0, STEPS.indexOf(this.place));
  }

  get place() {
    return this.path.split("/")[1] || "";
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
    this.text = found.business;
  }

  to(step) {
    this.host.go([SETUP.name, STEPS[step]].filter(Boolean).join("/"));
  }

  async named() {
    const title = this.renderRoot.querySelector("ui-input").value.trim();
    if (!title) return void this.renderRoot.querySelector("ui-input").check();
    if (title === this.data.title || await this.act("rename", [], { title })) this.to(1);
  }

  // What was written by hand. With it the setup is over (lib/onboarding.py).
  async told() {
    const begun = this.data.setup;  // read before the command: it may end the setup
    if (this.text.trim() !== this.found.business && !await this.act("business", [], { write: true }, this.text)) return;
    if (begun && !this.data.setup) this.host.go("", { replace: true }); else this.away();
  }

  // From the text about the business: back to the setup while it is open, else to the settings it was opened from.
  away() {
    if (this.data.setup) this.to(2); else this.host.go("_settings");
  }

  talk() {
    say(this, "asked", opening());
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

  // How an assistant stands. One that cannot say whether somebody is signed in is not called ready, but may be used.
  standing(one) {
    if (!one.installed) return { kind: "missing", word: t("Not installed"), detail: "" };
    if (one.signed_in === false) return { kind: "signed-out", word: t("Not signed in"), detail: t("Installed") };
    const detail = one.signed_in ? t("Installed and signed in") : t("It cannot say whether you are signed in.");
    return { kind: one.signed_in ? "ready" : "unsure", word: one.signed_in ? t("Ready") : t("Installed"), detail: one.in_turn ? detail : `${detail} ${t("Works only when you choose it yourself.")}` };
  }

  // The browser lets a page copy only on this computer or over HTTPS: elsewhere there is no button for it.
  async copy(text) {
    if (await navigator.clipboard.writeText(text).then(() => true, () => false)) this.copied = text;
  }

  todo(one, kind) {
    if (kind === "missing") return html`<div class="todo"><ui-button @click=${() => window.open(one.get, "_blank", "noopener")}>${t("How to install")}</ui-button></div>`;
    if (kind === "signed-out") {
      return html`<div class="todo"><small>${t("Type this in a terminal of the computer efex runs on:")}</small><code>${one.sign_in}</code>
        ${navigator.clipboard ? html`<ui-button @click=${() => this.copy(one.sign_in)}>${this.copied === one.sign_in ? t("Copied") : t("Copy")}</ui-button>` : nothing}</div>`;
    }
    return nothing;
  }

  one(one) {
    const { kind, word, detail } = this.standing(one);
    return html`<div class="one ${kind}" role="listitem"><span class="mark">${logo(one)}</span><div class="who"><strong>${one.label}</strong>${detail ? html`<small>${detail}</small>` : nothing}</div>
      <span class="stands">${kind === "ready" ? icon("check") : nothing}${word}</span>${this.todo(one, kind)}</div>`;
  }

  get assistant() {
    const said = !this.found ? t("Looking for your assistant …") : this.able ? t("Your assistant can start.") : t("Without an assistant you can look at everything, but nobody does the work. One of these is enough.");
    return html`<h1 tabindex="-1">${t("Who does the work?")}</h1><p>${t("efex works with Claude Code or Codex, with your own account.")} <span role="status">${said}</span></p>
      ${this.found ? html`<ui-group><div role="list">${this.found.assistants.map((one) => this.one(one))}</div></ui-group>` : html`<ui-activity label=${said}></ui-activity>`}
      ${this.found?.assistants.some((one) => ["missing", "signed-out"].includes(this.standing(one).kind)) ? html`<ui-button class="again" kind="quiet" ?disabled=${this.busy} @click=${() => this.look()}>${t("Look again")}</ui-button>` : nothing}
      ${this.note}${this.foot(() => this.to(2), this.found && !this.able ? t("Continue without") : t("Continue"))}`;
  }

  get talking() {
    const later = () => this.host.go("", { replace: true });
    return html`<h1 tabindex="-1">${t("Your assistant gets to know your business.")}</h1>
      <p>${t("It asks one question at a time and writes down what you say, for every app to read. You can stop whenever you like, and attach files such as a price list.")}
        ${this.found && !this.able ? html`<span role="status">${t("For that an assistant must be signed in.")}</span>` : nothing}</p>
      ${this.note}
      <footer><ui-button class="back" kind="quiet" @click=${() => this.to(1)}>${t("Back")}</ui-button>
        <ui-button @click=${() => this.host.go(`${SETUP.name}/${BUSINESS}`)}>${t("Write it myself")}</ui-button>
        ${this.found && !this.able ? html`<ui-button kind="filled" @click=${later}>${t("To the dashboard")}</ui-button>`
          : html`<ui-button kind="filled" ?disabled=${!this.found} @click=${() => this.talk()}>${t("Begin the talk")}</ui-button>`}</footer>`;
  }

  get business() {
    return html`<h1 tabindex="-1">${t("Your business")}</h1><p>${t("Every app and the assistant read this before they work.")}</p>
      ${this.found ? html`<ui-text label=${t("Your business")} rows="12" .value=${this.text} @input=${(event) => { this.text = event.currentTarget.value; }}></ui-text>` : nothing}
      ${this.note}
      <footer><ui-button class="back" kind="quiet" @click=${() => this.away()}>${t("Back")}</ui-button>
        ${this.able ? html`<ui-button @click=${() => this.talk()}>${t("Let the assistant ask")}</ui-button>` : nothing}
        <ui-button kind="filled" ?disabled=${this.busy || !this.found} @click=${() => this.told()}>${t("Save")}</ui-button></footer>`;
  }

  render() {
    if (this.place === BUSINESS) return this.business;
    const { step } = this;
    const progress = t("Step {n} of {all}").replace("{n}", step + 1).replace("{all}", STEPS.length);
    return html`<header><div class="bar" role="img" aria-label=${progress}>${STEPS.map((_, at) => html`<i class=${at <= step ? "done" : ""}></i>`)}</div>
      <ui-button kind="quiet" @click=${() => this.host.go("", { replace: true })}>${t("Later")}</ui-button></header>
      ${[this.name, this.assistant, this.talking][step]}`;
  }
}

if (!customElements.get("efex-setup")) customElements.define("efex-setup", EfexSetup);
