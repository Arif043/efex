// The accounts of the host this workspace is served by: who is signed in, and for an administrator
// everyone who may sign in. They lie with the host, at /auth/, above every app.
import { checked } from "../kit/session.js";

async function call(path, body) {
  const response = await checked(await fetch(`/auth/${path}`, { method: body ? "POST" : "GET", body: body && JSON.stringify(body),
    headers: body ? { "Content-Type": "application/json" } : {} }));
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || response.statusText);
  return data;
}

// Who is signed in, and the accounts if that one keeps them.
export async function people() {
  const me = await call("me");
  return { me, users: me.admin ? (await call("users")).users : [] };
}

export const myself = () => call("me");
export const addUser = (name, password, admin) => call("users", { name, password, admin });
export const removeUser = (name) => call(`users/${name}/remove`, {});
export const setRole = (name, admin) => call(`users/${name}/role`, { admin });
export const setPassword = (name, password) => call(`users/${name}/password`, { password });
export const changeOwnPassword = (current, password) => call("password", { current, password });
