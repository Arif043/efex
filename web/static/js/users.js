// The app "Users": your own account, and for an administrator everyone who may sign in to this
// workspace. A password is typed here and goes to the host; it is never shown again. It is the element
// <efex-users>, which asks the host itself: the accounts lie with the host, not with the workspace.
import { html, nothing } from "../kit/vendor/lit.js";
import { Accounts } from "./accounts.js";
import { Page } from "./page.js";
import { pageStyles } from "./styles-page.js";
import { language, t } from "./texts.js";
import { sure } from "../ui/ask.js";

const day = new Intl.DateTimeFormat(language, { dateStyle: "medium" });
const field = (label, name, type = "text", more = "") => html`<ui-row label=${t(label)}><ui-input class="long" label=${t(label)} name=${name} type=${type} required
  autocomplete=${more || "off"} minlength=${type === "password" && name !== "current" ? 12 : nothing}></ui-input></ui-row>`;
const act = (text, run, kind = "") => html`<ui-button kind=${kind || nothing} @click=${run}>${t(text)}</ui-button>`;

// What stands in the fields of the box the event came from, by their names; nothing if a field is not filled as it must be.
function given(box) {
  const fields = [...box.querySelectorAll("[name]")];
  if (!fields.every((entry) => !entry.check || entry.check())) return null;
  return { fields, values: Object.fromEntries(fields.map((entry) => [entry.getAttribute("name"), entry.localName === "ui-switch" ? entry.checked : entry.value])) };
}

export class EfexUsers extends Page {
  // active: the page is shown. Who is signed in and the accounts are asked whenever it comes into sight.
  static properties = { ...Page.properties, active: { type: Boolean }, people: { state: true }, notice: { state: true } };
  static styles = [pageStyles];

  constructor() {
    super();
    Object.assign(this, { people: null, notice: "" });
  }

  updated(changed) {
    if (changed.has("active") && this.active) this.meet();
  }

  async meet() {
    this.people = await this.accounts.people().catch((error) => { this.problem = error.message; return this.people; });
  }

  // A change to the accounts. Resolves to true if it was made; said: what to tell the user then.
  async manage(work, said = "") {
    Object.assign(this, { problem: "", notice: "" });
    const done = await work.then(() => true, (error) => { this.problem = error.message; return false; });
    await this.meet();
    this.notice = done ? said : "";
    return done;
  }

  // Hands the fields of a box to work. If that went well the fields are emptied.
  sent(work, said) {
    return async (event) => {
      const filled = given(event.currentTarget.closest("ui-fold, ui-group"));
      if (!filled || !await this.manage(work(filled.values), said)) return;
      for (const entry of filled.fields) Object.assign(entry, entry.localName === "ui-switch" ? { checked: false } : { value: "" });
    };
  }

  get accounts() {
    return new Accounts(this.host.server);
  }

  get mine() {
    const { me } = this.people;
    const change = this.sent((filled) => this.accounts.changeOwnPassword(filled.current, filled.password), "Password changed.");
    return html`<ui-group heading=${t("My account")} foot=${t("A password has at least 12 characters. Changing it signs you out everywhere else.")} @enter=${change}>
      <ui-row label=${me.name} detail=${t(me.admin ? "Administrator" : "User")}>${act("Sign out", this.host.signOut, "quiet")}</ui-row>
      ${field("Current password", "current", "password", "current-password")}${field("New password", "password", "password", "new-password")}
      <ui-row>${act("Change password", change, "filled")}</ui-row></ui-group>`;
  }

  person(user) {
    const own = user.name === this.people.me.name;
    const role = () => this.manage(this.accounts.setRole(user.name, !user.admin));
    const remove = async () => await sure(this, `${t("Remove this account?")} ${user.name}`, { yes: t("Remove"), no: t("Cancel"), bad: true }) && this.manage(this.accounts.removeUser(user.name));
    const renew = this.sent((filled) => this.accounts.setPassword(user.name, filled.password), "Password set.");
    return html`<ui-fold label=${user.name} detail=${`${t(user.admin ? "Administrator" : "User")} · ${t("since")} ${day.format(new Date(user.created * 1000))}`} @enter=${renew}>
      ${field("New password", "password", "password", "new-password")}
      <ui-row>${act(user.admin ? "Take administrator away" : "Make administrator", role, "quiet")}${own ? nothing : act("Remove", remove, "bad")}${act("Set password", renew)}</ui-row></ui-fold>`;
  }

  get adding() {
    const add = this.sent((filled) => this.accounts.addUser(filled.name, filled.password, filled.admin), "Account added.");
    return html`<ui-group heading=${t("New account")} foot=${t("Give the password to the person yourself. They change it under My account.")} @enter=${add}>
      ${field("Name", "name")}${field("Password", "password", "password", "new-password")}
      <ui-row label=${t("Administrator")} detail=${t("May add and remove accounts.")}><ui-switch name="admin" label=${t("Administrator")}></ui-switch></ui-row>
      <ui-row>${act("Add", add, "filled")}</ui-row></ui-group>`;
  }

  render() {
    if (!this.people) return html`<h1>${t("Users")}</h1>${this.note}`;
    const { me, users: all } = this.people;
    const said = this.notice ? html`<ui-note role="status">${t(this.notice)}</ui-note>` : nothing;
    const others = me.admin ? html`<ui-group heading=${t("Accounts")}>${all.map((user) => this.person(user))}</ui-group>${this.adding}`
      : html`<ui-note>${t("An administrator adds and removes accounts.")}</ui-note>`;
    return html`<h1>${t("Users")}</h1>${said}${this.mine}${others}${this.note}`;
  }
}

if (!customElements.get("efex-users")) customElements.define("efex-users", EfexUsers);
