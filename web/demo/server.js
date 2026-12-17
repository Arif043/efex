// The server of the demo: the four members of the browser's (kit/server.js), answered from memory. What the host
// would show comes from data.json, read from the café of demo/seed.py by demo/build.py; the notes, the inbox, the
// automations and the home screen change as a person changes them and are forgotten when the page is opened again.
// What a demo cannot do (an account, a key in the vault, an app taken in, a file added) is refused with a word why.
// An address it does not know is said in the console, so a page that asks for something new is noticed.
import { events } from "./answers.js";
import { DemoNotes } from "./notes.js";

const GERMAN = (globalThis.navigator?.language || "en").toLowerCase().startsWith("de");
export const NOT_HERE = GERMAN ? "In der Demo nicht möglich." : "Not possible in the demo.";
export const USER = "demo";
const SETTLE_MS = 60;  // like a host, the change is told a moment after the command

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
const refused = () => json({ error: NOT_HERE }, 403);
const read = (body) => (typeof body === "string" ? JSON.parse(body || "{}") : {});

// A body of server-sent events, like the host's answer in a chat.
function streamed(answer) {
  const encoder = new TextEncoder();
  const steps = [...answer];
  return new ReadableStream({
    async pull(controller) {
      const next = steps.shift();
      if (!next) return controller.close();
      await new Promise((done) => setTimeout(done, next.kind === "tool" ? 420 : 45));
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(next)}\n\n`));
    },
  });
}

export class DemoServer {
  // data: what demo/build.py wrote. base: where the workspace seems to be served, e.g. "/demo/aios/".
  constructor(data, base) {
    this.base = base;
    this.recorded = structuredClone(data);
    this.notes = new DemoNotes(this.recorded.get);
    this.homes = new Map();
    this.readers = new Set();
    // The members a page uses, bound, so the server can be handed on as it is or spread into another object.
    this.fetch = (url, init) => this.answer(url, init).catch((error) => json({ error: error.message }, 400));
    this.watch = (place, changed) => this.listen(place, changed);
    this.account = async () => USER;
    this.signOut = async () => {};
  }

  static async load(url, base) {
    return new DemoServer(await (await fetch(url)).json(), base);
  }

  listen(place, changed) {
    const reader = { place: place === null ? null : String(place).replace(/^\/|\/$/g, ""), changed };
    this.readers.add(reader);
    return () => this.readers.delete(reader);
  }

  // Tells the pages, as the host's stream does, that something of the workspace changed.
  told() {
    const place = this.base.replace(/^\/|\/$/g, "");
    setTimeout(() => { for (const reader of this.readers) if (reader.place === null || reader.place === place) reader.changed(); }, SETTLE_MS);
  }

  async answer(url, init = {}) {
    const address = new URL(url, globalThis.location?.href || "http://demo.test/");
    const method = (init.method || "GET").toUpperCase();
    if (address.pathname.startsWith("/auth/")) return this.auth(address.pathname.slice(6), method);
    const below = `${this.base}api/`;
    if (!address.pathname.startsWith(below)) return this.unknown(method, address.pathname);
    const path = decodeURIComponent(address.pathname.slice(below.length));
    return method === "GET" ? this.got(path, address.searchParams) : this.posted(path, init.body);
  }

  auth(path, method) {
    if (path === "me") return json({ name: USER, admin: true });
    if (path === "users" && method === "GET") return json({ users: [{ name: USER, admin: true, created: "2026-10-01T09:00:00" }] });
    return refused();
  }

  got(path, query) {
    const { get } = this.recorded;
    if (path === "notes") return json(this.notes.listed());
    if (path === "graph") return json(this.notes.graph());
    const note = path.match(/^notes\/([^/]+)$/);
    if (note) return this.notes.shown(note[1]) ? json(this.notes.shown(note[1])) : json({ error: "No such note" }, 404);
    if (path === "files") return json(this.recorded.files[query.get("folder") || ""] || { folders: [], files: [] });
    if (path === "chat/info") return json({ agents: [this.recorded.agent], speech: false, kept: false, app: { name: "_", title: this.recorded.title } });
    if (path === "chat/list") return json({ chats: [] });
    if (/^notes\/[^/]+\/versions$/.test(path)) return json(get[path] || { versions: [] });
    if (path in get) return json(get[path]);
    return this.unknown("GET", path);
  }

  posted(path, body) {
    const asked = read(body);
    if (path === "run") return json(this.ran(asked));
    if (path === "search") return json(this.notes.found(String(asked.text || "")));
    if (path === "chat") return new Response(streamed(events(asked.message || "")), { headers: { "Content-Type": "text/event-stream" } });
    if (path === "chat/join") return new Response("");
    if (["chat/end", "chat/stop", "chat/remove", "chat/answer"].includes(path)) return json({ ended: true, stopped: true, removed: true, answered: true });
    if (path === "files/open") return this.opened(String(asked.name || ""));
    return refused();
  }

  opened(name) {
    const text = this.recorded.texts[name];
    return text === undefined ? new Response("", { status: 404 }) : new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }

  unknown(method, path) {
    console.warn(`demo: nothing answers ${method} ${path}`);
    return json({ error: NOT_HERE }, 404);
  }

  // A command of the workspace's command line, as POST api/run gives it, answered as the host answers: ok, output, error.
  ran({ command, positional = [], options = {}, stdin = "" }) {
    try {
      const output = this.command(command, positional, options, stdin);
      if (output === undefined) return { ok: false, output: "", error: NOT_HERE };
      if (command !== "home") this.told();  // the home screen is this person's own: nothing to tell
      return { ok: true, output, error: "" };
    } catch (error) {
      return { ok: false, output: "", error: error.message };
    }
  }

  command(command, [first, second] = [], options, stdin) {
    const { notes } = this;
    const inbox = this.recorded.get.inbox;
    switch (command) {
      case "home":
        if (!options.set) return this.homes.get(first) || "{}";
        this.homes.set(first, stdin);
        return JSON.stringify({ kind: first, changed: true });
      case "note-write": return notes.write(first, stdin);
      case "note-add": return notes.add(String(options.title || ""), String(options.folder || ""), stdin);
      case "note-rename": return notes.rename(first, String(options.title || ""));
      case "note-move": return notes.move(first, String(options.to || ""));
      case "note-remove": return notes.remove(first);
      case "folder-add": notes.folders.add(String(options.folder || "")); return `Folder added: ${options.folder}`;
      case "answer": {
        const item = inbox.items.find((entry) => String(entry.id) === String(first));
        if (!item) throw new Error(`No open item ${first}. See 'inbox'.`);
        inbox.items = inbox.items.filter((entry) => entry !== item);
        this.recorded.get["widgets/inbox"].items = this.recorded.get["widgets/inbox"].items.filter((entry) => entry.title !== item.title);
        return `Item ${first}: ${second}`;
      }
      case "automation-pause":
      case "automation-resume": {
        const automation = inbox.automations.find((entry) => entry.name === first);
        if (!automation) throw new Error(`No automation ${first}`);
        automation.paused = command === "automation-pause";
        return `Automation ${first} ${automation.paused ? "paused" : "resumed"}`;
      }
      case "rename":
        this.recorded.get.apps.title = String(options.title || "").trim() || this.recorded.get.apps.title;
        return `The workspace is called ${this.recorded.get.apps.title} now`;
      default:
        return undefined;  // what a demo does not do: a key, an app, a call, a push, a file
    }
  }
}
