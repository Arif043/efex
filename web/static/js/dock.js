// The dock, as on a phone or a tablet: the two views of the workspace, and beside them every app that
// was started. A dot under an icon says the app runs. One bar marks the place you are in; it glides from
// icon to icon while the screen slides. Before the dock lies the bottom edge of the screen: inside an app the
// dock is out of sight until the pointer meets that edge.
import { html, nothing } from "../kit/vendor/lit.js";
import { AUTOMATIONS, FILES, INBOX, NOTES, RECORD, SETTINGS, USERS, VAULT } from "./home.js";
import { appIcon, picture } from "./icons.js";
import { entered } from "./lead.js";
import { t } from "./texts.js";

export const AGENT = "_agent";  // like the inbox and the settings: no app can have a name that starts with "_"
const OWN = [INBOX, AUTOMATIONS, FILES, VAULT, RECORD, USERS, SETTINGS];

// What can be started from the app menu, by its name in the address.
export function startable(shell) {
  return [...(shell.data?.apps || []).map((app) => ({ ...app, target: `${app.name}/` })), { ...NOTES, title: t(NOTES.title), target: `${NOTES.name}/` },
    ...OWN.map((app) => ({ ...app, title: t(app.title), target: app.name }))];
}

// How the dock behaves, chosen in the settings and kept by this browser: it steps aside inside an app (as
// set out in styles-dock.js), it always stays, or it is out of sight everywhere.
export const DOCK_MODES = [["apps", "Hidden inside an app"], ["shown", "Always in sight"], ["hidden", "Always hidden"]];
const KEY = "aios.dock";
export const dockMode = () => (DOCK_MODES.some(([mode]) => mode === localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : "apps");
// Keeps the mode in this browser and gives it back, for whoever shows the dock.
export function keptDock(mode) {
  localStorage.setItem(KEY, mode);
  return dockMode();
}
// Whether the dock is out of sight in the place that is shown. inApp: neither the app menu nor the chat.
export const away = (shell, inApp) => shell.dockMode === "hidden" || (shell.dockMode === "apps" && inApp);

const dot = (state) => html`<i class="dot ${state}"></i>`;

function view(shell, name, text, mark, current) {
  return html`<a draggable="false" role="link" tabindex="0" @click=${() => shell.host.go(name)} @keydown=${entered} class=${mark} title=${t(text)} aria-label=${t(text)} aria-current=${current ? "page" : nothing}>
    ${appIcon({ picture: picture(mark) })}${dot("")}</a>`;
}

// An app that was started. It arrives with a spring; the one just started bounces once.
function started(shell, app) {
  const current = shell.place === app.name;
  return html`<a draggable="false" role="link" tabindex="0" @click=${() => shell.host.go(app.target)} @keydown=${entered} class="run ${shell.launched === app.name ? "launch" : ""}" title=${app.title} aria-label=${app.title}
    aria-current=${current ? "page" : nothing}>${appIcon(app)}${dot("on")}</a>`;
}

export function dock(shell) {
  const known = startable(shell);
  const running = shell.running.map((name) => known.find((app) => app.name === name)).filter(Boolean);
  const agent = shell.place === AGENT;
  const home = !agent && !running.some((app) => app.name === shell.place);
  return html`<i class="edge" aria-hidden="true"></i><nav class="dock" aria-label=${t("Views")}><div class="glass">
    ${view(shell, "", "Apps", "apps", home)}${view(shell, AGENT, "Agent", "agent", agent)}
    ${running.length ? html`<span class="rule" aria-hidden="true"></span>` : nothing}${running.map((app) => started(shell, app))}<i class="here" aria-hidden="true"></i></div></nav>`;
}

// Puts the bar under the icon of the place that is shown. Called after every drawing and whenever the
// dock changes its width, e.g. while an app joins it.
export function mark(root) {
  const bar = root.querySelector(".dock .here");
  const icon = root.querySelector(".dock a[aria-current]");
  if (!bar || !icon) return;
  bar.style.setProperty("--x", `${icon.offsetLeft + icon.offsetWidth / 2}px`);
  requestAnimationFrame(() => bar.classList.add("placed"));  // the first place is taken at once, every later one glides
}
