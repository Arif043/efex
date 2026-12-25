// The demo of the workspace: the dashboard as it is, handed the demo's server (server.js) instead of the
// browser's. Served as plain files, it keeps its place after #/ (router.js), with the same way back.
import { language } from "../kit/language.js";
import { mount } from "../js/app.js";
import { hashes } from "../js/router.js";
import { install } from "../ui/spotlight.js";
import { DemoServer, USER } from "./server.js";

const BAND = { en: "Demo · sample data · nothing is kept", de: "Demo · Beispieldaten · nichts wird gespeichert", tr: "Demo · örnek veriler · hiçbir şey kaydedilmez" };
const base = new URL("..", import.meta.url).pathname;  // where the demo is served, also below a prefix
const server = await DemoServer.load(new URL("data.json", import.meta.url), base, language);

document.querySelector(".demo-band").textContent = BAND[language];
install(server.fetch);
mount(document.getElementById("app"), { base, user: USER, server, signOut: server.signOut, ...hashes() });
