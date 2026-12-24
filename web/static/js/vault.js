// The app "Vault": what the workspace keeps sealed, by name: keys of providers, tokens. A value is typed here and
// goes to the workspace; it is never shown again, only replaced or removed. What uses an entry names it in the
// settings; an app names its own in its contract, and what it needs and the vault lacks stands on top.
// It is the element <efex-vault>, which asks the workspace for the names whenever it comes into sight.
import { html, nothing } from "../kit/vendor/lit.js";
import { Api } from "./api.js";
import { Page } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { language, locale, t } from "./texts.js";
import { sure } from "../ui/ask.js";

const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
// What may use an entry (vault_commands.py), as people read it.
const USERS = { voice: "Voice in calls" };
const KEPT = { keychain: "The key of the vault lies in the keychain of this computer, not in the workspace.",
  file: "The key of the vault lies in a file of this computer's user, not in the workspace." };
const field = (label, name, type) => html`<ui-row label=${t(label)}><ui-input class="long" label=${t(label)} name=${name} type=${type} required autocomplete="off"></ui-input></ui-row>`;
const act = (text, run, kind = "") => html`<ui-button kind=${kind || nothing} @click=${run}>${t(text)}</ui-button>`;

export class EfexVault extends Page {
  // active: the page is shown. held: the entries and where the key lies. notice: what was done last.
  static properties = { ...Page.properties, active: { type: Boolean }, held: { state: true }, notice: { state: true } };
  static styles = [pageStyles];

  constructor() {
    super();
    Object.assign(this, { held: null, notice: "" });
  }

  updated(changed) {
    if (changed.has("active") && this.active) this.look();
  }

  async look() {
    this.held = await new Api(this.host.base, this.host.server).get("vault").catch((error) => { this.problem = error.message; return this.held; });
  }

  // Keeps what stands in the box the event came from, under `name` or the name typed there. The value leaves the page.
  async keep(event, name) {
    const fields = [...event.currentTarget.closest("ui-fold, ui-group").querySelectorAll("[name]")];
    if (!fields.every((entry) => entry.check())) return;
    const given = Object.fromEntries(fields.map((entry) => [entry.getAttribute("name"), entry.value]));
    this.notice = "";
    if (!await this.act("vault-set", [name || given.name.trim()], {}, given.value)) return;
    for (const entry of fields) entry.value = "";
    this.notice = "Kept in the vault.";
    await this.look();
  }

  // Not named remove(): that is the element's own, which takes it out of the page.
  async discard(name) {
    this.notice = "";
    if (await sure(this, `${t("Remove this entry?")} ${name}`, { yes: t("Remove"), no: t("Cancel"), bad: true }) && await this.act("vault-remove", [name])) await this.look();
  }

  // What an app needs and the vault does not hold yet: put in under the name the app takes it from.
  wanted(entry) {
    const title = typeof entry.title === "object" ? entry.title[language.slice(0, 2)] || entry.title.en || "" : entry.title;
    const put = (event) => this.keep(event, entry.name);
    return html`<ui-fold label=${entry.name} detail=${[entry.app, title].filter(Boolean).join(" · ")} open @enter=${put}>
      ${field("Value", "value", "password")}<ui-row>${act("Add", put, "filled")}</ui-row></ui-fold>`;
  }

  entry(held) {
    const users = held.used.map((user) => t(USERS[user] || user)).join(", ");
    const replace = (event) => this.keep(event, held.name);
    return html`<ui-fold label=${held.name} detail=${[`${t("changed")} ${day.format(new Date(held.changed))}`, users ? `${t("used by")}: ${users}` : ""].filter(Boolean).join(" · ")} @enter=${replace}>
      ${field("New value", "value", "password")}
      <ui-row>${users ? nothing : act("Remove", () => this.discard(held.name), "bad")}${act("Replace", replace)}</ui-row></ui-fold>`;
  }

  get adding() {
    const add = (event) => this.keep(event, "");
    return html`<ui-group heading=${t("New entry")} foot=${t("A name in lower case, e.g. google-ai. The value is sealed and never shown again.")} @enter=${add}>
      ${field("Name", "name", "text")}${field("Value", "value", "password")}<ui-row>${act("Add", add, "filled")}</ui-row></ui-group>`;
  }

  render() {
    if (!this.held) return html`<h1>${t("Vault")}</h1>${this.note}`;
    const { entries, kept, missing = [] } = this.held;
    const rows = entries.length ? entries.map((held) => this.entry(held)) : html`<ui-row label=${t("The vault is empty.")}></ui-row>`;
    const needed = missing.length ? html`<ui-group heading=${t("Needed by apps")} foot=${t("An app takes its key from the vault under this name.")}>${missing.map((entry) => this.wanted(entry))}</ui-group>` : nothing;
    return html`<h1>${t("Vault")}</h1>${this.notice ? html`<ui-note role="status">${t(this.notice)}</ui-note>` : nothing}${needed}
      <ui-group heading=${t("Entries")} foot=${t(KEPT[kept] || "")}>${rows}</ui-group>${this.adding}${this.note}`;
  }
}

if (!customElements.get("efex-vault")) customElements.define("efex-vault", EfexVault);
