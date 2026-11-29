// The app menu: one tile per app, as on a phone's home screen. Two tiles are the workspace's own:
// the inbox, with the number of what waits, and the settings.
import { h, show, t } from "./dom.js";
import { appIcon } from "./icons.js";

export const INBOX = { name: "_inbox", title: "Inbox", icon: "inbox", colour: "#ff453a" };
export const SETTINGS = { name: "_settings", title: "Settings", icon: "settings", colour: "#8e8e93" };

// opened: (tile element) => remembers where the app grows from.
function tile(app, badge, opened, own = false) {
  const title = own ? t(app.title) : app.title;
  return h("li", null, h("a", { class: "tile", href: `#/${app.name}${own ? "" : "/"}`, onclick: (event) => opened(event.currentTarget) },
    h("span", { class: "tile-icon" }, appIcon(app), badge ? h("i", { class: "badge", "aria-label": `${badge} ${t("open")}` }, badge) : null),
    h("span", { class: "tile-name" }, title)));
}

function empty(data, create) {
  return data.initialized
    ? h("p", { class: "hint" }, t("No app yet. Add one in a terminal:"), h("code", null, `aios.py --root "${data.root}" add <skill> <folder>`))
    : h("p", { class: "hint" }, t("This folder is no workspace yet."), h("code", null, data.root),
      h("button", { class: "primary", onclick: create }, t("Create workspace")));
}

// open: per app what its own check reports. waiting: how many items the inbox holds.
export function homePage(target, { data, open, waiting, opened, create }) {
  const apps = data.apps.map((app) => tile(app, open[app.name] ? "!" : "", opened));
  const own = data.initialized ? [tile(INBOX, waiting || "", opened, true), tile(SETTINGS, "", opened, true)] : [];
  const parts = [h("h1", null, data.title || "aios"), h("ul", { class: "tiles" }, apps, own)];
  show(target, parts, data.apps.length && data.initialized ? null : empty(data, create));
}
