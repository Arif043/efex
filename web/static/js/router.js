// Where the workspace is, as its address says it, and the way back. The dashboard and every app it mounts read
// and change the place only through what this hands them as host: path, link, go, back and onPath.
//
// Every entry of the browser's history that the workspace makes remembers the place it was made from (state.from).
// go pushes an entry, or with { replace: true } puts the new place in the current one: for a redirect, for a tab
// that is switched, for an app that is switched in the dock. back(fallback) goes one entry back when the one before
// is of the same place (the same app or page of the workspace), else it puts the fallback in the current entry.
// So a Back inside an app walks the way that was taken in it and never leaves the app, and the browser's own back,
// a swipe or Android's back walk the same history.

// The first parts of an address that are the host's and never a place of the workspace (lib/root.py keeps app
// names off them): a link there is followed as it is.
export const RESERVED = ["api", "apps", "auth", "changes", "health", "hooks", "img", "js", "kit", "login", "processes", "spotlight", "ui"];

const placeOf = (path) => path.split("/")[0];

// codec: how a place is read from and written into the address. path(): the place now. link(to): its address.
// parse(url): the place an address names, or null if it is not one of the workspace's.
function router(codec) {
  const listeners = new Set();
  const told = () => { for (const changed of listeners) changed(); };
  const state = () => history.state || {};
  if (state().from === undefined) history.replaceState({ ...state(), from: null }, "");

  const go = (place, { replace = false } = {}) => {
    const to = place.replace(/\/+$/, "");  // an app's own top, "<app>/", is the app
    if (to === codec.path()) return;
    if (replace && to === state().from) return void history.back();  // the place before: no second entry of it
    const from = replace ? state().from : codec.path();
    history[replace ? "replaceState" : "pushState"]({ from }, "", codec.link(to));
    told();
  };
  const back = (fallback = "") => {
    const { from } = state();
    if (from !== null && from !== undefined && placeOf(from) === placeOf(fallback)) history.back();
    else go(fallback, { replace: true });
  };

  window.addEventListener("popstate", told);
  // A link of the workspace is followed in the page, also one inside an app's shadow root: the click comes up
  // through it. A new tab, a download or another address is left to the browser.
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.composedPath().find((element) => element.tagName === "A" && element.hasAttribute?.("href"));
    if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
    const to = codec.parse(new URL(link.getAttribute("href"), link.baseURI));
    if (to === null) return;
    event.preventDefault();
    go(to);
  });
  // A row, a tile or Spotlight of the design system asks before it loads an address (ui/tokens.js, followed): a
  // place of the workspace opens in the page, a way back as one.
  window.addEventListener("ui-open", (event) => {
    const to = codec.parse(new URL(event.detail.href, location.href));
    if (to === null) return;
    event.preventDefault();
    if (event.detail.back) back(to);
    else go(to);
  });
  return { path: codec.path, link: (to) => codec.link(to.replace(/\/+$/, "")), go, back, onPath: (changed) => listeners.add(changed) };
}

// The place is the path below base: /_vault, /<app>/customers/c-1. An address of before, /#/_vault, is taken over.
export function paths(base) {
  if (location.hash.startsWith("#/")) history.replaceState(history.state, "", `${base}${location.hash.slice(2)}${location.search}`);
  const ours = (part) => !RESERVED.includes(part) && !part.includes(".");
  return router({
    path: () => (location.pathname.startsWith(base) ? location.pathname.slice(base.length) : ""),
    link: (to) => `${base}${to}`,
    parse: (url) => {
      if (url.origin !== location.origin || !url.pathname.startsWith(base) || url.hash) return null;
      const to = url.pathname.slice(base.length);
      return ours(placeOf(to)) ? to : null;
    },
  });
}

// The place is the part after #/: for pages served as plain files, like the demo, where no server answers a path.
export function hashes() {
  const made = router({
    path: () => location.hash.replace(/^#\/?/, ""),
    link: (to) => `#/${to}`,
    parse: (url) => (url.origin === location.origin && url.pathname === location.pathname && url.hash.startsWith("#/") ? url.hash.slice(2) : null),
  });
  // An address typed by hand changes only the part after #: the browser makes the entry, without a from.
  window.addEventListener("hashchange", () => { if (history.state === null) history.replaceState({ from: null }, ""); });
  return made;
}
