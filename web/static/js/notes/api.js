// The calls of the knowledge base to the server of the workspace. Where it lies comes from the host; who calls, the browser says with its session.
import { checked } from "../../kit/session.js";

export class Api {
  constructor(base) {
    this.base = base;
  }

  async call(path, body) {
    const response = await checked(await fetch(`${this.base}api/${path}`, { method: body ? "POST" : "GET", body: body && JSON.stringify(body),
      headers: body ? { "Content-Type": "application/json" } : {} }));
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || response.statusText);
    return data;
  }

  get(path) {
    return this.call(path);
  }

  // A command of the workspace's command line. stdin: what must not be an argument, a key or a long text.
  async run(command, positional = [], options = {}, stdin = "") {
    const done = await this.call("run", { command, positional, options, stdin });
    if (!done.ok) throw new Error(done.error.replace(/^Error: /, "") || "Command failed");
    return done.output;
  }
}

// The id of the note a command says it wrote: "Note 1a2b3c4d5e added: Title".
export const idIn = (output) => (String(output).match(/^Note (\w+) /) || [])[1] || "";
