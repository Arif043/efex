// The workspace alone on its page: the address below base is its path (router.js). Who uses it signed in with an account;
// without a session the page leaves for the sign-in page.
import { browser as server } from "../kit/server.js";
import { mount } from "./app.js";
import { paths } from "./router.js";
import { worker } from "./pushing.js";

const base = new URL("..", import.meta.url).pathname;  // where this app is served, also below a prefix
const user = await server.account();
worker(base);  // a call rings on this device also while the workspace is closed, if it was switched on (settings)
mount(document.getElementById("app"), { base, user, server, signOut: server.signOut, ...paths(base) });
