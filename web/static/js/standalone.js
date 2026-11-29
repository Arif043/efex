// The workspace alone on its page: the address after # is its path, the key comes once in the
// address and stays in the session storage of this tab. A host for a team has no key: there an account signs in.
import { account, signOut } from "../kit/session.js";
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

const token = takeToken();
const user = await account();  // "" on a host without accounts: there the key counts
window.addEventListener("hashchange", () => { if (location.hash.includes("token=")) { takeToken(); location.reload(); } });
mount(document.getElementById("app"), { base, token, user, signOut: user ? signOut : null, path: () => location.hash.replace(/^#\/?/, ""),
  link: (to) => `#/${to}`, go: (to) => { location.hash = `#/${to}`; },
  onPath: (changed) => window.addEventListener("hashchange", () => { if (!location.hash.includes("token=")) changed(); }) });
