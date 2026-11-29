// The workspace as a module: mount(target, host) draws two views, the app menu and the chat with the
// workspace's agent, and a dock that switches between them. An app opened from the menu fills the
// screen above the dock. Like every app the workspace keeps to its element, so it can itself be an
// app of a larger one.
import { hideApps, showApp } from "./apps.js";
import { workspaceChat } from "./chat_setup.js";
import { h, language, t } from "./dom.js";
import { homePage, INBOX, SETTINGS } from "./home.js";
import { get, host, post, setHost } from "./host.js";
import { icon } from "./icons.js";
import { inboxPage } from "./inbox.js";
import { settingsPage } from "./settings.js";

const AGENT = "_agent";  // like the inbox and the settings: no app can have a name that starts with "_"
const LOOK_MS = 5000;
const view = { data: null, open: {}, desk: null, seen: "", origin: null, chat: null, pages: {}, dock: null, screen: null, root: null };

const place = () => host.path().split("/")[0];
const appAt = () => view.data.apps.find((app) => app.name === place());

// The dock: the two views as icons on a bar of glass, as on a phone. A dot marks where you are.
function dock() {
  const at = place();
  const entry = (name, text, mark) => h("a", { href: `#/${name}`, class: mark, title: t(text), "aria-label": t(text),
    "aria-current": (name === AGENT) === (at === AGENT) && !appAt() ? "page" : null }, h("span", { class: "dock-icon" }, icon(mark)));
  view.dock.replaceChildren(h("div", { class: "glass" }, entry("", "Apps", "apps"), entry(AGENT, "Agent", "agent")));
}

// The page grows from the tile that was tapped, as an app does on a phone.
function grow(page) {
  if (!view.origin) return;
  const frame = view.screen.getBoundingClientRect();
  page.style.transformOrigin = `${view.origin.x - frame.left}px ${view.origin.y - frame.top}px`;
  page.classList.remove("opening");
  void page.offsetWidth;  // lets the animation start again
  page.classList.add("opening");
  view.origin = null;
}

function only(name) {
  for (const [key, page] of Object.entries(view.pages)) page.hidden = key !== name;
  if (name !== "stage") hideApps();
  if (name !== "home" && name !== "agent") grow(view.pages[name]);
}

const opened = (tile) => { const box = tile.querySelector(".app-icon").getBoundingClientRect(); view.origin = { x: box.left + box.width / 2, y: box.top + box.height / 2 }; };
const fresh = () => { view.seen = ""; return load(); };

function drawHome() {
  homePage(view.pages.home, { data: view.data, open: view.open, waiting: view.desk?.items.length || 0, opened,
    create: () => post("run", { command: "init" }).then(fresh) });
}

async function render() {
  const at = place();
  const app = appAt();
  view.root.classList.toggle("in-app", Boolean(app));
  dock();
  if (app) { only("stage"); return showApp(view.pages.stage, app); }
  if (at === AGENT) return only("agent");
  if (at === INBOX.name && view.desk) { only("inbox"); return inboxPage(view.pages.inbox, view.desk, fresh); }
  if (at === SETTINGS.name && view.desk) { only("settings"); return settingsPage(view.pages.settings, view.data, view.desk, fresh); }
  only("home");
  return drawHome();
}

// What waits, what ran and what every app's check reports: asked every few seconds, drawn only when it changed.
async function look() {
  if (!view.data?.initialized) return;
  const [desk, check] = await Promise.all([get("inbox").catch(() => null), get("check").catch(() => ({ apps: [] }))]);
  const seen = JSON.stringify([desk, check]);
  const focused = view.root.getRootNode().activeElement;  // never redraw under the user's hands
  const typing = view.root.contains(focused) && ["TEXTAREA", "INPUT", "SELECT"].includes(focused?.tagName);
  if (!desk || seen === view.seen || typing || view.root.querySelector("dialog[open]")) return;
  view.seen = seen;
  view.desk = desk;
  view.open = Object.fromEntries(check.apps.map((app) => [app.name, app.open]));
  if (!appAt() && place() !== AGENT) render();
}

async function load() {
  view.data = await get("apps");
  await look();
  await render();
}

function frame(target) {
  const sheet = h("link", { rel: "stylesheet", href: new URL("../css/aios.css", import.meta.url).href });
  const styled = new Promise((done) => { sheet.onload = sheet.onerror = done; });
  const page = (name, kind = "section") => { view.pages[name] = h(kind, { class: `page ${name}`, hidden: "" }); return view.pages[name]; };
  view.screen = h("main", { class: "screen" }, page("home"), page("agent"), page("inbox"), page("settings"), page("stage", "div"));
  view.dock = h("nav", { class: "dock", "aria-label": t("Views") });
  view.root = h("div", { class: "aios", lang: language }, view.screen, view.dock);
  target.replaceChildren(sheet, view.root);
  setHost({ root: view.root });
  return styled;
}

// target: an element or a shadow root. given: see host.js.
export async function mount(target, given) {
  setHost(given);
  await frame(target);
  if (!host.token) {
    view.pages.home.hidden = false;
    return view.pages.home.replaceChildren(h("p", { class: "error" }, t("Open the address that aios printed. It carries the key for this start.")));
  }
  view.chat = workspaceChat(view.pages.agent, look);
  view.pages.agent.hidden = false;  // on the page while the chat draws: its style sheet loads only there
  await view.chat.mount();
  view.chat.layout({ wide: true });
  host.onPath(render);
  setInterval(look, LOOK_MS);
  return load().catch((problem) => { only("home"); view.pages.home.replaceChildren(h("p", { class: "error" }, problem.message)); });
}
