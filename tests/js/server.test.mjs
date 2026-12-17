// The server a page is handed (kit/server.js): every call of the workspace goes to it, none past it to the browser's
// own fetch, /changes or /auth. That is what lets another server, e.g. one of a demo, take the host's place.
// Run: node --test tests/js/
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const KIT = join(ROOT, "host/agents/web");

// The host serves its kit below kit/ of every app; here that folder is host/agents/web.
const KIT_URL = new URL("../../host/agents/web/", import.meta.url).href;
registerHooks({ resolve(specifier, context, next) {
  const at = specifier.lastIndexOf("/kit/");
  if (at >= 0 && context.parentURL?.includes("/web/static/js/")) return next(KIT_URL + specifier.slice(at + 5), context);
  return next(specifier, context);
} });

const { Api } = await import("../../web/static/js/api.js");
const { Api: NotesApi } = await import("../../web/static/js/notes/api.js");
const { Accounts } = await import("../../web/static/js/accounts.js");
const { ChatApi } = await import("../../host/agents/web/api.js");
const { browser } = await import("../../host/agents/web/server.js");

// A server that answers every call with the given JSON and keeps what it was asked.
function server(answer = { ok: true, output: "done" }) {
  const asked = [];
  return { asked, fetch: async (url, init = {}) => { asked.push({ url, method: init.method || "GET", body: init.body });
    return new Response(JSON.stringify(answer), { headers: { "Content-Type": "application/json" } }); } };
}

// While a test runs, the browser's own fetch may not be reached.
function sealed(run) {
  return async () => {
    const own = globalThis.fetch;
    globalThis.fetch = () => { throw new Error("the browser's fetch was called"); };
    try { await run(); } finally { globalThis.fetch = own; }
  };
}

test("the browser's server has the four members a page uses", () => {
  assert.deepEqual(Object.keys(browser).sort(), ["account", "fetch", "signOut", "watch"]);
  assert.ok(Object.isFrozen(browser));
});

test("the workspace asks the server it was handed", sealed(async () => {
  const given = server({ ok: true, output: "Note written." });
  const api = new Api("/w/", given);
  assert.equal(await api.said("note-write", ["Preise"], { text: "neu" }), "Note written.");
  await api.get("apps");
  assert.deepEqual(given.asked.map(({ url, method }) => `${method} ${url}`), ["POST /w/api/run", "GET /w/api/apps"]);
  assert.deepEqual(JSON.parse(given.asked[0].body), { command: "note-write", positional: ["Preise"], options: { text: "neu" } });
}));

test("the context app and the accounts ask it too", sealed(async () => {
  const given = server({ folders: [], files: [], users: [], admin: true, name: "demo" });
  await new NotesApi("/apps/_context/", given).get("notes");
  assert.deepEqual(await new Accounts(given).people(), { me: { folders: [], files: [], users: [], admin: true, name: "demo" }, users: [] });
  assert.deepEqual(given.asked.map(({ url }) => url),
    ["/apps/_context/api/notes", "/auth/me", "/auth/users"]);
}));

test("the chat asks it, and its answer streams from it", sealed(async () => {
  const asked = [];
  const streaming = { fetch: async (url, init) => { asked.push(url);
    return new Response("data: {\"kind\":\"text\",\"text\":\"Hallo\"}\n\ndata: {\"kind\":\"done\"}\n\n"); } };
  const events = [];
  for await (const event of new ChatApi("/", streaming).stream({ chat: "c1", text: "Hi" })) events.push(event);
  assert.deepEqual(asked, ["/api/chat"]);
  assert.deepEqual(events, [{ kind: "text", text: "Hallo" }, { kind: "done" }]);
}));

// Every file of the workspace and of the kit, but those that are the browser's server themselves.
const OWN = new Set(["server.js", "session.js", "changes.js"]);
function pages(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return entry.name === "vendor" ? [] : pages(path);
    return entry.name.endsWith(".js") && !(folder === KIT && OWN.has(entry.name)) ? [path] : [];
  });
}

test("no page reaches past the server it was handed", () => {
  const past = [
    [/(?<![.\w])(?<!async )fetch\(/, "calls the browser's fetch"],
    [/new EventSource\(/, "opens /changes itself"],
    [/kit\/(session|changes)\.js"/, "takes the browser's session or changes, not the server it is handed"],
  ];
  const found = [];
  for (const file of [...pages(join(ROOT, "web/static/js")), ...pages(KIT)]) {
    const text = readFileSync(file, "utf8");
    for (const [pattern, says] of past) if (pattern.test(text)) found.push(`${relative(ROOT, file)} ${says}`);
  }
  assert.deepEqual(found, []);
});
