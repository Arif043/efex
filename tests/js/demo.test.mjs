// The server of the demo (web/demo/server.js): what it answers from memory, what changes and what it refuses.
// Run: node --test tests/js/
import assert from "node:assert/strict";
import { test } from "node:test";
import { DemoServer, NOT_HERE, USER } from "../../web/demo/server.js";

const BASE = "/demo/efex/";
const note = (id, title, content, folder = "") => ({ id, title, content, updated: "2026-11-01T08:00:00", folder });

// A café of two notes, the way demo/build.py writes it.
function data() {
  const notes = [note("a1", "Café", "# Café\n\n> Ein Café.\n\n- [[Kuchen]]"), note("b2", "Kuchen", "# Kuchen\n\n> Jeden Morgen frisch.", "Angebot")];
  const get = {
    apps: { initialized: true, root: "~/Workspaces/Café", title: "Café", apps: [], widgets: [] },
    notes: { initialized: true, root: "~/Workspaces/Café/context", folders: ["Angebot"], notes: notes.map(({ id, title, folder }) => ({ id, title, folder })) },
    inbox: { items: [{ id: 1, kind: "approval", title: "Bestellung: 08:00" }], automations: [{ name: "wochenplan", paused: false }], runs: [] },
    "widgets/inbox": { items: [{ title: "Bestellung: 08:00" }] },
  };
  for (const entry of notes) get[`notes/${entry.id}`] = entry;
  return { title: "Café", get, files: { "": { folders: [], files: [{ name: "Preise.txt" }] } }, texts: { "Preise.txt": "Kaffee 3,40 €" },
    agents: [{ name: "claude", label: "Claude Code", available: true, models: [{ id: "", label: "Default" }] },
      { name: "codex", label: "Codex", available: true, models: [{ id: "", label: "Default" }] }] };
}

const server = () => new DemoServer(data(), BASE);
const got = async (demo, path) => (await demo.fetch(`${BASE}api/${path}`)).json();
const ran = async (demo, command, positional = [], options = {}, stdin = "") =>
  (await demo.fetch(`${BASE}api/run`, { method: "POST", body: JSON.stringify({ command, positional, options, stdin }) })).json();

test("it has the four members of the browser's server", () => {
  const demo = server();
  for (const member of ["fetch", "watch", "account", "signOut"]) assert.equal(typeof demo[member], "function");
  assert.equal(typeof { ...demo }.fetch, "function", "spread into another object it still works");
});

test("the workspace is answered from what was recorded", async () => {
  const demo = server();
  assert.equal((await got(demo, "apps")).title, "Café");
  assert.equal((await got(demo, "files?folder=")).files[0].name, "Preise.txt");
  assert.equal(await (await demo.fetch(`${BASE}api/files/open`, { method: "POST", body: JSON.stringify({ name: "Preise.txt" }) })).text(), "Kaffee 3,40 €");
  assert.deepEqual(await (await demo.fetch("/auth/me")).json(), { name: USER, admin: true });
  assert.equal(await demo.account(), USER);
  // The account's day, as the host gives it: seconds since 1970, which the page of the users makes a date of.
  const [account] = (await (await demo.fetch("/auth/users")).json()).users;
  assert.equal(new Date(account.created * 1000).toISOString(), "2026-10-01T09:00:00.000Z");
});

test("a note that is written links anew, and the others see it", async () => {
  const demo = server();
  assert.deepEqual((await got(demo, "notes/b2")).backlinks, [{ id: "a1", title: "Café" }]);
  const done = await ran(demo, "note-write", ["b2"], {}, "# Kuchen\n\nGehört zu: [[Café]]");
  assert.deepEqual(done, { ok: true, output: "Note b2 written: Kuchen", error: "" });
  assert.deepEqual((await got(demo, "notes/a1")).backlinks, [{ id: "b2", title: "Kuchen" }]);
  assert.deepEqual((await got(demo, "graph")).lines, [["a1", "b2"], ["b2", "a1"]]);
});

test("a note is added, renamed with its links, found and removed", async () => {
  const demo = server();
  const added = await ran(demo, "note-add", [], { title: "Torte", folder: "Angebot" }, "");
  const id = added.output.match(/^Note (\w+) /)[1];
  assert.equal((await got(demo, "notes")).notes.length, 3);
  await ran(demo, "note-rename", ["b2"], { title: "Kuchen des Tages" });
  assert.match((await got(demo, "notes/a1")).content, /\[\[Kuchen des Tages\]\]/);
  assert.deepEqual((await (await demo.fetch(`${BASE}api/search`, { method: "POST", body: JSON.stringify({ text: "frisch" }) })).json()).notes.map((found) => found.id), ["b2"]);
  assert.deepEqual(await ran(demo, "note-remove", [id]), { ok: true, output: "Note removed: Torte", error: "" });
  assert.equal((await got(demo, "notes")).notes.length, 2);
});

test("an approval that is answered leaves the inbox and its widget", async () => {
  const demo = server();
  assert.equal((await ran(demo, "answer", ["1", "yes"])).ok, true);
  assert.deepEqual((await got(demo, "inbox")).items, []);
  assert.deepEqual((await got(demo, "widgets/inbox")).items, []);
  assert.equal((await ran(demo, "answer", ["1", "yes"])).ok, false);
});

test("a change is told to the pages that listen, the home screen is not", async () => {
  const demo = server();
  let told = 0;
  const stop = demo.watch(BASE, () => { told += 1; });
  await ran(demo, "home", ["desktop"], { set: true }, "{\"layout\":[]}");
  assert.equal(await (await ran(demo, "home", ["desktop"])).output, "{\"layout\":[]}");
  await ran(demo, "automation-pause", ["wochenplan"]);
  await new Promise((done) => setTimeout(done, 100));
  assert.equal(told, 1);
  stop();
});

test("what a demo cannot do is refused with a word why", async () => {
  const demo = server();
  assert.deepEqual(await ran(demo, "vault-set", ["google-ai"], {}, "secret"), { ok: false, output: "", error: NOT_HERE });
  const added = await demo.fetch("/auth/users", { method: "POST", body: "{}" });
  assert.equal(added.status, 403);
  assert.equal((await (await demo.fetch(`${BASE}api/skills/add`, { method: "POST", body: "" })).json()).error, NOT_HERE);
});

test("the chat streams a prepared answer as the host's would", async () => {
  const demo = server();
  const response = await demo.fetch(`${BASE}api/chat`, { method: "POST", body: JSON.stringify({ message: "Wann bestellen wir Kaffee? / coffee" }) });
  const text = await response.text();
  const events = text.trim().split("\n\n").map((block) => JSON.parse(block.slice(6)));
  assert.equal(events[0].kind, "tool");
  assert.ok(events.filter((event) => event.kind === "text").map((event) => event.text).join("").length > 40);
});

test("an address nobody answers is said, not passed to a server", async () => {
  const demo = server();
  const warned = [];
  const own = console.warn;
  console.warn = (said) => warned.push(said);
  try {
    assert.equal((await demo.fetch(`${BASE}api/nothing`)).status, 404);
    assert.equal((await demo.fetch("/elsewhere")).status, 404);
  } finally { console.warn = own; }
  assert.deepEqual(warned, ["demo: nothing answers GET nothing", "demo: nothing answers GET /elsewhere"]);
});

// An app of the café, the way demo/build.py writes it: what was read of it, and a demo module of its own.
function withApp(module) {
  const recorded = data();
  recorded.get.apps.apps = [{ name: "board", title: "Board", base: "apps/board/", demo: "js/demo.js" }];
  recorded.apps = { board: { get: { board: { cards: [{ id: "1", title: "Kuchen" }] } }, files: {}, texts: {} } };
  return new DemoServer(recorded, BASE, { board: module });
}

test("an app is answered from what was read of it, and its demo module runs its commands", async () => {
  const module = {
    ran: (command, [id], options, stdin, get) => {
      if (command !== "add") return undefined;
      get.board.cards.push({ id: "2", title: options.title });
      return "2";
    },
    got: (path, query, get) => (path === "cards" ? { count: get.board.cards.length, only: query.get("only") } : undefined),
    posted: (path, body) => (path === "find" ? { hits: [body.text] } : undefined),
  };
  const demo = withApp(module);
  const at = `${BASE}apps/board/api/`;
  let told = 0;
  demo.watch(`${BASE}apps/board/`, () => { told += 1; });
  assert.deepEqual(await (await demo.fetch(`${at}board`)).json(), { cards: [{ id: "1", title: "Kuchen" }] });
  const done = await (await demo.fetch(`${at}run`, { method: "POST", body: JSON.stringify({ command: "add", options: { title: "Torte" } }) })).json();
  assert.deepEqual(done, { ok: true, output: "2", error: "" });
  assert.equal((await (await demo.fetch(`${at}board`)).json()).cards.length, 2);
  assert.deepEqual(await (await demo.fetch(`${at}cards?only=open`)).json(), { count: 2, only: "open" });
  assert.deepEqual(await (await demo.fetch(`${at}find`, { method: "POST", body: JSON.stringify({ text: "Torte" }) })).json(), { hits: ["Torte"] });
  const info = await (await demo.fetch(`${at}chat/info`)).json();
  assert.deepEqual([info.app.title, info.agents.map((agent) => agent.name)], ["Board", ["claude", "codex"]]);
  await new Promise((settled) => setTimeout(settled, 100));
  assert.equal(told, 1, "the page of the app hears of the change");
});

test("what an app's demo module does not take is refused, and an app without one only shows", async () => {
  const at = `${BASE}apps/board/api/`;
  for (const module of [{ ran: () => undefined }, undefined]) {
    const demo = withApp(module);
    const done = await (await demo.fetch(`${at}run`, { method: "POST", body: JSON.stringify({ command: "remove", positional: ["1"] }) })).json();
    assert.deepEqual(done, { ok: false, output: "", error: NOT_HERE });
    assert.equal((await demo.fetch(`${at}upload`, { method: "POST", body: "{}" })).status, 403);
  }
  const failing = withApp({ ran: () => { throw new Error("No card 9"); } });
  assert.equal((await (await failing.fetch(`${at}run`, { method: "POST", body: JSON.stringify({ command: "move", positional: ["9"] }) })).json()).error, "No card 9");
});

test("the context check follows broken and repaired links in the demo", async () => {
  const demo = server();
  assert.deepEqual((await got(demo, "notes")).issues, []);
  await ran(demo, "note-write", ["a1"], {}, "[[Torte]]");
  assert.deepEqual((await got(demo, "notes")).issues, [
    { kind: "missing", id: "a1", title: "Café", target: "Torte" },
    { kind: "alone", id: "a1", title: "Café" },
    { kind: "alone", id: "b2", title: "Kuchen" },
  ]);
  await ran(demo, "note-write", ["a1"], {}, "[[Kuchen]]");
  assert.deepEqual((await got(demo, "notes")).issues, []);
});

test("what runs in the background is made up from the apps, and a service that is stopped can be started again", async () => {
  const demo = withApp(undefined);
  const listed = async () => (await demo.fetch("/processes")).json();
  const post = (path, body) => demo.fetch(`/processes/${path}`, { method: "POST", body: JSON.stringify(body) }).then((response) => response.json());
  const first = await listed();
  assert.deepEqual(first.apps.map((app) => [app.prefix, app.processes.map((one) => `${one.kind}:${one.state}`)]),
    [["", ["agent:idle"]], ["apps/board", ["worker:running", "worker:running", "agent:answering"]]]);
  assert.deepEqual(first.apps[1].processes.slice(0, 2).map((one) => one.name), ["listen", "reminders"]);
  assert.equal(first.host.all.processes, 1 + 3 + 1 + 1 + 4);
  assert.deepEqual(await post("stop", { app: "apps/board", kind: "worker", name: "reminders" }), { stopped: true });
  assert.deepEqual(await post("stop", { app: "apps/board", kind: "agent", chat: "order-7", helper: "" }), { stopped: true });
  assert.deepEqual((await listed()).apps[1].processes.map((one) => [one.name, one.state, Boolean(one.pid)]), [["listen", "running", true], ["reminders", "stopped", false]]);
  assert.deepEqual(await post("stop", { app: "apps/board", kind: "worker", name: "reminders" }), { stopped: false });
  assert.deepEqual(await post("start", { app: "apps/board", name: "reminders" }), { started: true });
  assert.deepEqual((await listed()).apps[1].processes.map((one) => one.state), ["running", "running"]);
  assert.equal((await demo.fetch("/processes/stop", { method: "POST", body: JSON.stringify({ app: "apps/none" }) })).status, 400);
});

test("the search finds pages and notes, and its last line is for the agent", async () => {
  const demo = new DemoServer({ ...data(), own: [{ place: "_inbox", picture: "inbox", title: { en: "Inbox", de: "Eingang" } }] }, BASE, {}, "de");
  const found = async (query) => (await (await demo.fetch(`/spotlight?${query}`)).json()).items.map((item) => [item.kind, item.title, item.open]);
  assert.deepEqual(await found("text=inbox"), [["app", "Eingang", "#/_inbox"], ["ask", "", "#/_agent"]]);
  assert.deepEqual(await found("text=frisch"), [["note", "Kuchen", "#/_notes/n/b2"], ["ask", "", "#/_agent"]]);
  assert.deepEqual(await found("text=frisch&within=1"), []);
});
