// The app "Users": your own account, and for an administrator everyone who may sign in to this
// workspace. A password is typed here and goes to the host; it is never shown again.
import { html, nothing } from "../kit/vendor/lit.js";
import { addUser, changeOwnPassword, removeUser, setPassword, setRole } from "./accounts.js";
import { language, t } from "./texts.js";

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

// Hands the fields of a box to work. If that went well the fields are emptied.
function sent(shell, work, said) {
  return async (event) => {
    const filled = given(event.currentTarget.closest("ui-fold, ui-group"));
    if (!filled || !await shell.manage(work(filled.values), said)) return;
    for (const entry of filled.fields) Object.assign(entry, entry.localName === "ui-switch" ? { checked: false } : { value: "" });
  };
}

function mine(shell) {
  const { me } = shell.people;
  const change = sent(shell, (filled) => changeOwnPassword(filled.current, filled.password), "Password changed.");
  return html`<ui-group heading=${t("My account")} foot=${t("A password has at least 12 characters. Changing it signs you out everywhere else.")} @enter=${change}>
    <ui-row label=${me.name} detail=${t(me.admin ? "Administrator" : "User")}>${act("Sign out", shell.host.signOut, "quiet")}</ui-row>
    ${field("Current password", "current", "password", "current-password")}${field("New password", "password", "password", "new-password")}
    <ui-row>${act("Change password", change, "filled")}</ui-row></ui-group>`;
}

function person(shell, user) {
  const own = user.name === shell.people.me.name;
  const role = () => shell.manage(setRole(user.name, !user.admin));
  const remove = () => confirm(`${t("Remove this account?")} ${user.name}`) && shell.manage(removeUser(user.name));
  const renew = sent(shell, (filled) => setPassword(user.name, filled.password), "Password set.");
  return html`<ui-fold label=${user.name} detail=${`${t(user.admin ? "Administrator" : "User")} · ${t("since")} ${day.format(new Date(user.created * 1000))}`} @enter=${renew}>
    ${field("New password", "password", "password", "new-password")}
    <ui-row>${act(user.admin ? "Take administrator away" : "Make administrator", role, "quiet")}${own ? nothing : act("Remove", remove, "bad")}${act("Set password", renew)}</ui-row></ui-fold>`;
}

function adding(shell) {
  const add = sent(shell, (filled) => addUser(filled.name, filled.password, filled.admin), "Account added.");
  return html`<ui-group heading=${t("New account")} foot=${t("Give the password to the person yourself. They change it under My account.")} @enter=${add}>
    ${field("Name", "name")}${field("Password", "password", "password", "new-password")}
    <ui-row label=${t("Administrator")} detail=${t("May add and remove accounts.")}><ui-switch name="admin" label=${t("Administrator")}></ui-switch></ui-row>
    <ui-row>${act("Add", add, "filled")}</ui-row></ui-group>`;
}

export function users(shell) {
  if (!shell.people) return html`<h1>${t("Users")}</h1>`;
  const { me, users: all } = shell.people;
  const said = shell.notice ? html`<ui-note role="status">${t(shell.notice)}</ui-note>` : nothing;
  const others = me.admin ? html`<ui-group heading=${t("Accounts")}>${all.map((user) => person(shell, user))}</ui-group>${adding(shell)}`
    : html`<ui-note>${t("An administrator adds and removes accounts.")}</ui-note>`;
  return html`<h1>${t("Users")}</h1>${said}${mine(shell)}${others}`;
}
