// The demo of the workspace: the dashboard as it is, handed the demo's server (server.js) instead of the
// browser's. Served as plain files, it keeps its place after #/ (router.js), with the same way back.
import { mount } from "../js/app.js";
import { hashes } from "../js/router.js";
import { DemoServer, USER } from "./server.js";

const GERMAN = (navigator.language || "en").toLowerCase().startsWith("de");
const base = new URL("..", import.meta.url).pathname;  // where the demo is served, also below a prefix
const server = await DemoServer.load(new URL("data.json", import.meta.url), base);

document.querySelector(".demo-band").textContent = GERMAN ? "Demo · Beispieldaten · nichts wird gespeichert" : "Demo · sample data · nothing is kept";
mount(document.getElementById("app"), { base, user: USER, server, signOut: server.signOut, ...hashes() });
