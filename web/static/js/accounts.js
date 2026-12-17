// The accounts of the host this workspace is served by: who is signed in, and for an administrator
// everyone who may sign in. They lie with the host, at /auth/, above every app.
import { browser } from "../kit/server.js";

export class Accounts {
  // server: the one the workspace was handed (kit/server.js).
  constructor(server = browser) {
    this.server = server;
  }

  async call(path, body) {
    const response = await this.server.fetch(`/auth/${path}`, { method: body ? "POST" : "GET", body: body && JSON.stringify(body),
      headers: body ? { "Content-Type": "application/json" } : {} });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || response.statusText);
    return data;
  }

  // Who is signed in, and the accounts if that one keeps them.
  async people() {
    const me = await this.call("me");
    return { me, users: me.admin ? (await this.call("users")).users : [] };
  }

  myself() { return this.call("me"); }
  addUser(name, password, admin) { return this.call("users", { name, password, admin }); }
  removeUser(name) { return this.call(`users/${name}/remove`, {}); }
  setRole(name, admin) { return this.call(`users/${name}/role`, { admin }); }
  setPassword(name, password) { return this.call(`users/${name}/password`, { password }); }
  changeOwnPassword(current, password) { return this.call("password", { current, password }); }
}
