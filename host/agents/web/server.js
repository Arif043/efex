// The server a page talks to, as one object it is handed instead of reaching for the browser's own: how it asks
// (fetch), where it hears that something changed (watch) and who is signed in (account, signOut). The workspace
// gives it to every app in its host (host.server); a page that is handed none takes the browser's.
//
//   import { browser } from "<base>kit/server.js";
//   const server = host.server || browser;
//   const answer = await server.fetch(`${host.base}api/items`);   // a fetch: same arguments, same answer
//   const stop = server.watch(host.base, () => reload());
//
// Another server with the same four members, e.g. one that answers from memory, takes the place of the host's:
// the pages stay as they are.
import { watch } from "./changes.js";
import { account, checked, signOut } from "./session.js";

export const browser = Object.freeze({
  fetch: async (url, init) => checked(await fetch(url, init)),  // an ended session leads to the sign-in page
  watch,
  account,
  signOut,
});
