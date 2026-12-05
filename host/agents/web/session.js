// Who uses this page. A host has accounts: the browser holds the session in a cookie no script can read,
// and a page only asks who it is.
function toSignIn() {
  location.assign(`/login?next=${encodeURIComponent(location.pathname + location.hash)}`);
  return new Promise(() => {});  // the page is leaving: nothing after this may run
}

// The account that is signed in, "" if the host cannot be asked. Nobody signed in: on to the sign-in page. A page
// that is signed in gets Spotlight with it (ui/spotlight.js): every page of the host alike, no app does anything for it.
export async function account() {
  const answer = await fetch("/auth/me").catch(() => null);
  if (answer?.status === 401) return toSignIn();
  if (answer?.ok) import("../ui/spotlight.js").then((spot) => spot.install()).catch(() => {});  // on every page that is signed in
  return answer?.ok ? (await answer.json()).name : "";
}

export async function signOut() {
  await fetch("/auth/logout", { method: "POST" }).catch(() => {});
  return toSignIn();
}

// An answer of the server, passed on. If it says the session has ended, the person signs in again.
export function checked(response) {
  return response.status === 401 ? toSignIn() : response;
}
