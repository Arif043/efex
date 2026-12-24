// What runs beside the host for its apps, asked of the host itself: the processes lie with the host, at
// /processes, above every app (host/asgi_processes.py). Only an administrator is answered.
import { browser } from "../kit/server.js";

export class Processes {
  // server: the one the workspace was handed (kit/server.js).
  constructor(server = browser) {
    this.server = server;
  }

  async call(path, body) {
    const response = await this.server.fetch(`/processes${path}`, { method: body ? "POST" : "GET", body: body && JSON.stringify(body),
      headers: body ? { "Content-Type": "application/json" } : {} });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || response.statusText);
    return data;
  }

  // The host and the processes of every app, with what each takes of the computer.
  listed() { return this.call(""); }
  // named: { app, kind, chat, helper }, as monitor-figures.js names a row.
  stop(named) { return this.call("/stop", named); }
  start(named) { return this.call("/start", named); }
}
