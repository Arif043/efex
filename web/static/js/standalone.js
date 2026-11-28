// The workspace alone on its page: the address after # is its path, the key comes once in the
// address and stays in the session storage of this tab.
import { mount } from "./app.js";

const base = new URL("..", import.meta.url).pathname;
const KEY = `${base}aios-token`;

function takeToken() {
  const found = location.hash.match(/token=([\w-]+)/);
  if (found) {
    sessionStorage.setItem(KEY, found[1]);
    history.replaceState(null, "", "#/");
  }
  return sessionStorage.getItem(KEY) || "";
}

window.addEventListener("hashchange", () => { if (location.hash.includes("token=")) { takeToken(); location.reload(); } });
mount(document.getElementById("app"), { base, token: takeToken(), path: () => location.hash.replace(/^#\/?/, ""),
  link: (to) => `#/${to}`, go: (to) => { location.hash = `#/${to}`; },
  onPath: (changed) => window.addEventListener("hashchange", () => { if (!location.hash.includes("token=")) changed(); }) });
