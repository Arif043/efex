// The workspace alone on its page: the address after # is its path. Who uses it signed in with an account;
// without a session the page leaves for the sign-in page.
import { account, signOut } from "../kit/session.js";
import { mount } from "./app.js";

const base = new URL("..", import.meta.url).pathname;  // where this app is served, also below a prefix
const user = await account();
mount(document.getElementById("app"), { base, user, signOut, path: () => location.hash.replace(/^#\/?/, ""),
  link: (to) => `#/${to}`, go: (to) => { location.hash = `#/${to}`; }, onPath: (changed) => window.addEventListener("hashchange", changed) });
