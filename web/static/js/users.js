// The app "Users": your own account, and for an administrator everyone who may sign in to this
// workspace. A password is typed here and goes to the host; it is never shown again.
import { html, nothing } from "../kit/vendor/lit.js";
import { addUser, changeOwnPassword, removeUser, setPassword, setRole } from "./accounts.js";
import { language, t } from "./texts.js";

const day = new Intl.DateTimeFormat(language, { dateStyle: "medium" });
const field = (label, name, type = "text", more = "") => html`<label class="field"><span>${t(label)}</span>
  <input name=${name} type=${type} required autocomplete=${more || "off"} minlength=${type === "password" && name !== "current" ? 12 : nothing}></label>`;

// A form that hands its fields to work. If that went well the fields are emptied.
function sent(shell, work, said) {
  return async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (await shell.manage(work(Object.fromEntries(new FormData(form))), said)) form.reset();
  };
}

function mine(shell) {
  const { me } = shell.people;
  const change = sent(shell, (given) => changeOwnPassword(given.current, given.password), "Password changed.");
  return html`<section class="group"><h2>${t("My account")}</h2><div class="cells">
    <div class="cell"><div class="what">${me.name}<small>${t(me.admin ? "Administrator" : "User")}</small></div>
      <button class="quiet" @click=${shell.host.signOut}>${t("Sign out")}</button></div>
    <form @submit=${change}>${field("Current password", "current", "password", "current-password")}
      ${field("New password", "password", "password", "new-password")}
      <div class="cell end"><button class="primary">${t("Change password")}</button></div></form></div>
    <p class="foot">${t("A password has at least 12 characters. Changing it signs you out everywhere else.")}</p></section>`;
}

function person(shell, user) {
  const own = user.name === shell.people.me.name;
  const role = () => shell.manage(setRole(user.name, !user.admin));
  const remove = () => confirm(`${t("Remove this account?")} ${user.name}`) && shell.manage(removeUser(user.name));
  const renew = sent(shell, (given) => setPassword(user.name, given.password), "Password set.");
  return html`<details class="cell fold"><summary><div class="what">${user.name}
    <small>${t(user.admin ? "Administrator" : "User")} · ${t("since")} ${day.format(new Date(user.created * 1000))}</small></div></summary>
    <form class="inner" @submit=${renew}>${field("New password", "password", "password", "new-password")}
      <div class="cell end"><button>${t("Set password")}</button></div></form>
    <div class="cell end"><button class="quiet" @click=${role}>${t(user.admin ? "Take administrator away" : "Make administrator")}</button>
      ${own ? nothing : html`<button class="quiet bad" @click=${remove}>${t("Remove")}</button>`}</div></details>`;
}

function adding(shell) {
  const add = sent(shell, (given) => addUser(given.name, given.password, given.admin === "on"), "Account added.");
  return html`<section class="group"><h2>${t("New account")}</h2><form class="cells" @submit=${add}>
    ${field("Name", "name")}${field("Password", "password", "password", "new-password")}
    <label class="cell"><input type="checkbox" name="admin"><div class="what">${t("Administrator")}<small>${t("May add and remove accounts.")}</small></div></label>
    <div class="cell end"><button class="primary">${t("Add")}</button></div></form>
    <p class="foot">${t("Give the password to the person yourself. They change it under My account.")}</p></section>`;
}

export function users(shell) {
  if (!shell.people) return html`<h1>${t("Users")}</h1>`;
  const { me, users: all } = shell.people;
  const said = shell.notice ? html`<p class="ok" role="status">${t(shell.notice)}</p>` : nothing;
  const others = me.admin ? html`<section class="group"><h2>${t("Accounts")}</h2><div class="cells">${all.map((user) => person(shell, user))}</div></section>${adding(shell)}`
    : html`<p class="foot">${t("An administrator adds and removes accounts.")}</p>`;
  return html`<h1>${t("Users")}</h1>${said}${mine(shell)}${others}`;
}
