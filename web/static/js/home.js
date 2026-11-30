// The app menu: one tile per app, as on a phone's home screen. Five tiles are the workspace's own:
// the knowledge base every app shares, the inbox, with the number of what waits, the files of the apps,
// the users and the settings.
import { html, nothing } from "../kit/vendor/lit.js";
import { appIcon, picture } from "./icons.js";
import { t } from "./texts.js";
import { menuOf } from "./tile-menu.js";

// The knowledge base is drawn by a module of the workspace itself, mounted like the module of an app.
export const NOTES = { name: "_notes", title: "Knowledge base", icon: "notes", colour: "#6b4ee6", base: "", module: "js/notes/app.js" };
export const INBOX = { name: "_inbox", title: "Inbox", icon: "inbox", colour: "#ff453a", picture: picture("inbox") };
export const USERS = { name: "_users", title: "Users", icon: "customers", colour: "#5e5ce6" };
export const FILES = { name: "_files", title: "Files", icon: "folder", colour: "#0a84ff" };
export const SETTINGS = { name: "_settings", title: "Settings", icon: "settings", colour: "#8e8e93", picture: picture("settings") };

// own: a tile of the workspace itself. An app's tile has a menu besides: clone, name and purpose, remove.
function tile(app, target, title, badge, shell, own = true) {
  const menu = own ? { click: (event) => shell.from(event.currentTarget) } : menuOf(shell, app);
  return html`<li><a class="tile" draggable="false" href=${shell.host.link(target)} title=${app.purpose || nothing} aria-haspopup=${own ? nothing : "menu"} @click=${menu.click}
    @contextmenu=${menu.contextmenu} @pointerdown=${menu.pointerdown} @pointerup=${menu.stop} @pointermove=${menu.stop} @pointercancel=${menu.stop}>
    <span class="tile-icon">${appIcon(app)}${badge ? html`<i class="badge" aria-label=${`${badge} ${t("open")}`}>${badge}</i>` : nothing}</span>
    <span class="tile-name">${title}</span></a></li>`;
}

function empty(shell) {
  const { data } = shell;
  if (data.initialized && data.apps.length) return nothing;
  return data.initialized
    ? html`<p class="hint">${t("No app yet. Add one in a terminal:")}<code>aios.py add &lt;skill&gt; &lt;folder&gt;</code></p>`
    : html`<p class="hint">${t("This folder is no workspace yet.")}<code>${data.root}</code>
        <ui-button kind="filled" @click=${() => shell.run("init")}>${t("Create workspace")}</ui-button></p>`;
}

export function home(shell) {
  const { data } = shell;
  const waiting = shell.desk?.items.length || "";
  return html`<h1>${data.title || "aios"}</h1>
    <ul class="tiles">
      ${data.apps.map((app) => tile(app, `${app.name}/`, app.title, shell.open[app.name] ? "!" : "", shell, false))}
      ${data.initialized ? [tile(NOTES, `${NOTES.name}/`, t(NOTES.title), "", shell), tile(INBOX, INBOX.name, t(INBOX.title), waiting, shell), tile(FILES, FILES.name, t(FILES.title), "", shell), tile(USERS, USERS.name, t(USERS.title), "", shell),
        tile(SETTINGS, SETTINGS.name, t(SETTINGS.title), "", shell)] : nothing}
    </ul>${empty(shell)}`;
}
