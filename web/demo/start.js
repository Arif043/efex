// The demo of the workspace: the dashboard as it is, handed the demo's server (server.js) instead of the
// browser's. The address after # is its path, as on the workspace's own page.
import { mount } from "../js/app.js";
import { DemoServer, USER } from "./server.js";

const GERMAN = (navigator.language || "en").toLowerCase().startsWith("de");
const base = new URL("..", import.meta.url).pathname;  // where the demo is served, also below a prefix
const server = await DemoServer.load(new URL("data.json", import.meta.url), base);

document.querySelector(".demo-band").textContent = GERMAN ? "Demo · Beispieldaten · nichts wird gespeichert" : "Demo · sample data · nothing is kept";
mount(document.getElementById("app"), { base, user: USER, server, signOut: server.signOut, path: () => location.hash.replace(/^#\/?/, ""),
  link: (to) => `#/${to}`, go: (to) => { location.hash = `#/${to}`; }, onPath: (changed) => window.addEventListener("hashchange", changed) });
