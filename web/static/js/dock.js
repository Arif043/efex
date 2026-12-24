// The dock, as on a phone or a tablet: the two views of the workspace, and beside them every app that
// was started. A dot under an icon says the app runs. One bar marks the place you are in; it glides from
// icon to icon while the screen slides. Before the dock lies the bottom edge of the screen: inside an app the
// dock is out of sight until the pointer meets that edge.
import { html, nothing } from "../kit/vendor/lit.js";
import { AUTOMATIONS, BACKUPS, FILES, INBOX, MONITOR, NOTES, RECORD, SETTINGS, STORE, USERS, VAULT } from "./home.js";
import { appIcon, picture } from "./icons.js";
import { entered } from "./lead.js";
import { t } from "./texts.js";
import "./dock-menu.js";

export const AGENT = "_agent";  // like the inbox and the settings: no app can have a name that starts with "_"
const OWN = [INBOX, AUTOMATIONS, FILES, STORE, VAULT, BACKUPS, RECORD, MONITOR, USERS, SETTINGS];

// What can be started from the app menu, by its name in the address.
export function startable(shell) {
  return [...(shell.data?.apps || []).map((app) => ({ ...app, target: `${app.name}/` })), { ...NOTES, title: t(NOTES.title), target: `${NOTES.name}/` },
    ...OWN.map((app) => ({ ...app, title: t(app.title), target: app.name }))];
}

// How the dock behaves, chosen in the settings and kept by this browser: it steps aside inside an app (as
// set out in styles-dock.js), it always stays, or it is out of sight everywhere.
export const DOCK_MODES = [["apps", "Hidden inside an app"], ["shown", "Always in sight"], ["hidden", "Always hidden"]];
const KEY = "efex.dock";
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
  return html`<a draggable="false" role="link" tabindex="0" @click=${() => shell.host.go(name, { replace: true })} @keydown=${entered} class=${mark} title=${t(text)} aria-label=${t(text)} aria-current=${current ? "page" : nothing}>
    ${appIcon({ picture: picture(mark) })}${dot("")}</a>`;
}

const HOLD_MS = 500;   // how long a finger rests on an icon before its menu opens
const SLID_MS = 450;   // after this the page of an app that was quit has left the screen

// What an icon of a started app answers to besides a tap: the right mouse button, the menu key, a long touch.
function menuOf(shell, app) {
  let timer = 0;
  let held = false;
  const open = (icon) => shell.renderRoot.querySelector("efex-dock-menu").open(app, icon);
  return { stop: () => clearTimeout(timer), contextmenu: (event) => open(event.currentTarget),
    pointerdown: (event) => {
      held = false;
      const icon = event.currentTarget;
      if (event.pointerType !== "mouse") timer = setTimeout(() => { held = true; open(icon); }, HOLD_MS);
    },
    click: () => { if (held) held = false; else shell.host.go(app.target, { replace: true }); } };
}

// An app that was started. It arrives with a spring; the one just started bounces once.
function started(shell, app) {
  const current = shell.place === app.name;
  const on = menuOf(shell, app);
  return html`<a draggable="false" role="link" tabindex="0" aria-haspopup="menu" data-app=${app.name} @click=${on.click} @keydown=${entered} class="run ${shell.launched === app.name ? "launch" : ""}" title=${app.title} aria-label=${app.title}
    @contextmenu=${on.contextmenu} @pointerdown=${on.pointerdown} @pointerup=${on.stop} @pointermove=${on.stop} @pointercancel=${on.stop}
    aria-current=${current ? "page" : nothing}>${appIcon(app)}${dot("on")}</a>`;
}

// The icon of an app that is quit leaves the dock the way it came: it lifts a little, then shrinks and sinks
// while the icons beside it close the gap. Resolves when it is out of sight; whoever asked for less motion waits for nothing.
function leave(shell, name) {
  const icon = shell.renderRoot.querySelector(`.dock a.run[data-app="${name}"]`);
  if (!icon || matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  return icon.animate([{ maxWidth: "60px", marginLeft: "0px", opacity: 1, transform: "none" },
    { maxWidth: "60px", marginLeft: "0px", opacity: 1, transform: "scale(1.14) translateY(-7px)", offset: 0.28 },
    { maxWidth: "0px", marginLeft: "-14px", opacity: 0, transform: "scale(0.2) translateY(18px)" }],
  { duration: 380, easing: "cubic-bezier(0.4, 0, 0.6, 1)", fill: "forwards" });
}

// Quits an app: it leaves the dock, and its page is taken down once it is out of sight. From the app itself the
// way leads to the app menu. Started again, it begins anew, as after its window was closed.
async function quit(shell, name) {
  if (shell.place === name) {
    shell.host.go("", { replace: true });
    shell.path = shell.host.path();  // at once: an app that is shown counts as started
  }
  const leaving = leave(shell, name);
  await leaving?.finished.catch(() => {});
  shell.running = shell.running.filter((held) => held !== name);
  await shell.updateComplete;
  leaving?.cancel();  // the page may draw the next app with this very element: it must not stay out of sight
  setTimeout(() => { if (!shell.running.includes(name)) shell.slots.drop(name); }, SLID_MS);
}

export function dock(shell) {
  const known = startable(shell);
  const running = shell.running.map((name) => known.find((app) => app.name === name)).filter(Boolean);
  const agent = shell.place === AGENT;
  const home = !agent && !running.some((app) => app.name === shell.place);
  return html`<i class="edge" aria-hidden="true"></i><nav class="dock" aria-label=${t("Views")}><div class="glass"><div class="row">
    ${view(shell, "", "Apps", "apps", home)}${view(shell, AGENT, "Agent", "agent", agent)}
    ${running.length ? html`<span class="rule" aria-hidden="true"></span>` : nothing}${running.map((app) => started(shell, app))}<i class="here" aria-hidden="true"></i></div></div></nav>
    <efex-dock-menu @quit=${(event) => quit(shell, event.detail)}></efex-dock-menu>`;
}

// Where the dock is wider than the screen (a phone with many apps started), its row is wiped sideways. When
// the place changes, the row brings the icon of the new place into sight; a row the finger wiped stays
// where it was until then.
function inSight(row, icon, again) {
  const wide = row.scrollWidth > row.clientWidth + 1;
  row.classList.toggle("wide", wide);
  const place = icon.dataset.app || icon.className;
  if (!wide || (row.dataset.at === place && !again)) return;
  row.dataset.at = place;
  const left = icon.offsetLeft - row.scrollLeft;
  if (left >= 0 && left + icon.offsetWidth <= row.clientWidth) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  row.scrollTo({ left: icon.offsetLeft - (row.clientWidth - icon.offsetWidth) / 2, behavior: calm ? "auto" : "smooth" });
}

// Puts the bar under the icon of the place that is shown. Called after every drawing and whenever the
// dock changes its width, e.g. while an app joins it. again: the icon of the place may have moved, bring it into sight once more.
export function mark(root, again = false) {
  const bar = root.querySelector(".dock .here");
  const icon = root.querySelector(".dock a[aria-current]");
  if (!bar || !icon) return;
  bar.style.setProperty("--x", `${icon.offsetLeft + icon.offsetWidth / 2}px`);
  inSight(bar.parentElement, icon, again);
  requestAnimationFrame(() => bar.classList.add("placed"));  // the first place is taken at once, every later one glides
}
