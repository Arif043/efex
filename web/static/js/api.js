// The workspace's calls to its server. Where it lies comes from the host; who calls, the browser says with its session.
import { browser } from "../kit/server.js";

export class Api {
  // server: the one the workspace was handed (kit/server.js).
  constructor(base, server = browser) {
    Object.assign(this, { base, server });
  }

  async call(path, body) {
    const response = await this.server.fetch(`${this.base}api/${path}`, { method: body ? "POST" : "GET", body: body && JSON.stringify(body),
      headers: body ? { "Content-Type": "application/json" } : {} });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || response.statusText);
    return data;
  }

  get(path) {
    return this.call(path);
  }

  // A command of the workspace's own command line. Its error text becomes the error. stdin: what the command
  // reads instead of taking it as an argument, e.g. a value for the vault.
  async run(command, positional = [], options = {}, stdin = undefined) {
    return this.said(command, positional, options, stdin);
  }

  // The same, and what the command printed.
  async said(command, positional = [], options = {}, stdin = undefined) {
    const done = await this.call("run", { command, positional, options, stdin });
    if (!done.ok) throw new Error(done.error.replace(/^Error: /, ""));
    return done.output;
  }
}
