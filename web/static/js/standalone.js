// The workspace alone on its page: the address after # is its path. Who uses it signed in with an account;
// without a session the page leaves for the sign-in page.
import { browser as server } from "../kit/server.js";
import { mount } from "./app.js";
import { worker } from "./pushing.js";

const base = new URL("..", import.meta.url).pathname;  // where this app is served, also below a prefix
const user = await server.account();
worker(base);  // a call rings on this device also while the workspace is closed, if it was switched on (settings)
mount(document.getElementById("app"), { base, user, server, signOut: server.signOut, path: () => location.hash.replace(/^#\/?/, ""),
  link: (to) => `#/${to}`, go: (to) => { location.hash = `#/${to}`; }, onPath: (changed) => window.addEventListener("hashchange", changed) });
