// The workspace as a module: mount(target, host) draws the bar, the overview with the chat of the
// workspace's agent, and the apps. Like every app it keeps to its element, so a workspace can itself
// be an app of a larger one.
import { hideApps, showApp } from "./apps.js";
import { workspaceChat } from "./chat_setup.js";
import { h, language, t } from "./dom.js";
import { get, host, post, setHost } from "./host.js";
import { inboxPage } from "./inbox.js";

const INBOX = "_inbox";  // no app can have this name
const LOOK_MS = 5000;
const view = { data: null, open: {}, waiting: 0, chat: null, talk: null, bar: null, overview: null, stage: null, desk: null };

function state() {
  const count = Object.values(view.open).filter(Boolean).length;
  return h("span", { class: `state ${count ? "open" : ""}` }, count ? `${count} ${t("open points")}` : t("all in order"));
}

function bar(current) {
  const tab = (name, title) => h("a", { href: `#/${name}`, "aria-current": name === current ? "page" : null },
    title, view.open[name] ? h("i", { class: "dot", title: t("open points") }) : null);
  view.bar.replaceChildren(h("b", { class: "title" }, view.data.title || "aios"),
    h("nav", null, tab("", t("Overview")), view.data.apps.map((app) => tab(`${app.name}/`, app.title)),
      view.data.initialized ? h("a", { href: `#/${INBOX}`, "aria-current": current === INBOX ? "page" : null }, t("Inbox"),
        view.waiting ? h("i", { class: "count" }, view.waiting) : null) : null), state());
}

function card(app) {
  const open = view.open[`${app.name}/`];
  return h("a", { class: `card ${open ? "open" : ""}`, href: `#/${app.name}/` }, h("b", null, app.title), h("span", null, app.description),
    open ? h("pre", null, open.split("\n").slice(1, -1).join("\n")) : null);
}

function setup() {
  const create = () => post("run", { command: "init" }).then(load);
  return view.data.initialized
    ? h("div", { class: "hint" }, t("No app yet."), " ", t("Add an app in a terminal:"), h("pre", null, `aios.py --root "${view.data.root}" add <skill> <folder>`))
    : h("div", { class: "hint" }, t("This folder is no workspace yet."), h("pre", null, view.data.root), h("button", { class: "primary", onclick: create }, t("Create workspace")));
}

function overview() {
  const side = h("aside", null, h("h2", null, t("Apps")), view.data.apps.length ? view.data.apps.map(card) : setup());
  view.overview.replaceChildren(view.talk, side);
}

// What every app's own check reports. Asked after the page stands and after every answer of the agent.
async function look() {
  const found = await get("check").catch(() => ({ apps: [] }));
  view.open = Object.fromEntries(found.apps.map((app) => [`${app.name}/`, app.open]));
  render();
}

// The inbox is asked every few seconds: an automation may wait for a yes at any time.
async function desk() {
  if (!view.data?.initialized) return;
  const data = await get("inbox").catch(() => null);
  if (!data) return;
  const changed = JSON.stringify(data) !== view.deskSeen;
  view.deskSeen = JSON.stringify(data);
  if (view.waiting !== data.items.length) { view.waiting = data.items.length; bar(current()); }
  const focused = view.desk.getRootNode().activeElement;  // never redraw under the user's hands
  const typing = view.desk.contains(focused) && ["TEXTAREA", "INPUT", "SELECT"].includes(focused.tagName) && Boolean(focused.value);
  if (current() === INBOX && changed && !typing) inboxPage(view.desk, data, () => { view.deskSeen = ""; desk(); });
}

function current() {
  const name = host.path().split("/")[0];
  if (name === INBOX) return INBOX;
  return view.data.apps.some((item) => item.name === name) ? `${name}/` : "";
}

async function render() {
  const name = host.path().split("/")[0];
  const app = view.data.apps.find((item) => item.name === name);
  bar(current());
  view.overview.hidden = Boolean(app) || name === INBOX;
  view.stage.hidden = !app;
  view.desk.hidden = name !== INBOX;
  if (name === INBOX) {
    hideApps();
    view.deskSeen = "";
    return desk();
  }
  if (!app) {
    hideApps();
    return overview();
  }
  return showApp(view.stage, app);
}

async function load() {
  view.data = await get("apps");
  await render();
  if (view.data.apps.length) look();
}

function frame(target) {
  const sheet = h("link", { rel: "stylesheet", href: new URL("../css/aios.css", import.meta.url).href });
  const styled = new Promise((done) => { sheet.onload = sheet.onerror = done; });
  view.bar = h("header", { class: "bar" });
  view.overview = h("main", { class: "overview" });
  view.stage = h("div", { class: "stage", hidden: "" });
  view.desk = h("main", { class: "desk", hidden: "" });
  target.replaceChildren(sheet, h("div", { class: "aios", lang: language }, view.bar, view.overview, view.stage, view.desk));
  return styled;
}

// target: an element or a shadow root. given: see host.js.
export async function mount(target, given) {
  setHost(given);
  await frame(target);
  if (!host.token) {
    return view.overview.replaceChildren(h("p", { class: "note bad" }, t("Open the address that aios printed. It carries the key for this start.")));
  }
  view.talk = h("section", { class: "talk" });
  view.overview.append(view.talk);  // on the page before the chat draws: its style sheet loads only there
  view.chat = workspaceChat(view.talk, look);
  await view.chat.mount();
  host.onPath(render);
  setInterval(desk, LOOK_MS);
  return load().then(desk).catch((problem) => view.overview.replaceChildren(h("p", { class: "note bad" }, problem.message)));
}
