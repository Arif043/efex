// The dock, as on a phone or a tablet: the two views of the workspace, and beside them every app that
// was started. A dot under an icon says the app runs; under the place you are in it stretches to a bar.
import { html, nothing } from "../kit/vendor/lit.js";
import { INBOX, SETTINGS, USERS } from "./home.js";
import { appIcon, picture } from "./icons.js";
import { t } from "./texts.js";

export const AGENT = "_agent";  // like the inbox and the settings: no app can have a name that starts with "_"
const OWN = [INBOX, USERS, SETTINGS];

// What can be started from the app menu, by its name in the address.
export function startable(shell) {
  return [...(shell.data?.apps || []).map((app) => ({ ...app, target: `${app.name}/` })),
    ...OWN.map((app) => ({ ...app, title: t(app.title), target: app.name }))];
}

const dot = (state) => html`<i class="dot ${state}"></i>`;

function view(shell, name, text, mark, current) {
  return html`<a href=${shell.host.link(name)} class=${mark} title=${t(text)} aria-label=${t(text)} aria-current=${current ? "page" : nothing}>
    ${appIcon({ picture: picture(mark) })}${dot(current ? "here" : "")}</a>`;
}

// An app that was started. It arrives with a spring; the one just started bounces once.
function started(shell, app) {
  const current = shell.place === app.name;
  return html`<a href=${shell.host.link(app.target)} class="run ${shell.launched === app.name ? "launch" : ""}" title=${app.title} aria-label=${app.title}
    aria-current=${current ? "page" : nothing}>${appIcon(app)}${dot(current ? "here" : "on")}</a>`;
}

export function dock(shell) {
  const known = startable(shell);
  const running = shell.running.map((name) => known.find((app) => app.name === name)).filter(Boolean);
  const agent = shell.place === AGENT;
  const home = !agent && !running.some((app) => app.name === shell.place);
  return html`<nav class="dock" aria-label=${t("Views")}><div class="glass">
    ${view(shell, "", "Apps", "apps", home)}${view(shell, AGENT, "Agent", "agent", agent)}
    ${running.length ? html`<span class="rule" aria-hidden="true"></span>` : nothing}${running.map((app) => started(shell, app))}</div></nav>`;
}
