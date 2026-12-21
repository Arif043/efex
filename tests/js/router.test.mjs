// The way through the workspace: places as paths, and a Back that walks the way taken inside a place.
import assert from "node:assert/strict";
import { test } from "node:test";
import { hashes, paths } from "../../web/static/js/router.js";

// A browser with one tab: its history, its address, and the events a page hears.
function browser(address) {
  const window = new EventTarget();
  const document = new EventTarget();
  const entries = [{ url: new URL(address), state: null }];
  let at = 0;
  const location = {
    get href() { return entries[at].url.href; }, get origin() { return entries[at].url.origin; },
    get pathname() { return entries[at].url.pathname; }, get hash() { return entries[at].url.hash; }, get search() { return entries[at].url.search; },
  };
  const history = {
    get state() { return entries[at].state; }, get length() { return entries.length; },
    pushState(state, _, url) { entries.splice(at + 1, Infinity, { url: new URL(url, location.href), state }); at += 1; },
    replaceState(state, _, url) { entries[at] = { url: url ? new URL(url, location.href) : entries[at].url, state }; },
    back() { if (at > 0) { at -= 1; window.dispatchEvent(new Event("popstate")); } },
  };
  Object.assign(globalThis, { window, document, history, location });
  return { entries: () => entries.map((entry) => entry.url.pathname + entry.url.hash), at: () => at };
}

test("a place is a path below the base, and an address of before with #/ is taken over", () => {
  browser("https://example.test/aios/#/_files/notes");
  const host = paths("/aios/");
  assert.equal(host.path(), "_files/notes");
  assert.equal(host.link("_vault"), "/aios/_vault");
  assert.equal(host.link("notes/"), "/aios/notes");
  assert.equal(location.pathname, "/aios/_files/notes");
});

test("Back walks the way taken inside a place and never leaves it", () => {
  const tab = browser("https://example.test/");
  const host = paths("/");
  host.go("_notes");
  host.go("_notes/n/1");
  host.go("_notes/n/2");
  host.back("_notes");
  assert.equal(host.path(), "_notes/n/1");
  host.back("_notes");
  host.back("_notes");
  assert.equal(host.path(), "_notes");
  host.go("_notes/n/3");
  assert.deepEqual(tab.entries(), ["/", "/_notes", "/_notes/n/3"]);
});

test("Back after an address opened from outside puts the place's top in its entry", () => {
  const tab = browser("https://example.test/_notes/n/7");
  const host = paths("/");
  host.back("_notes");
  assert.deepEqual([host.path(), tab.entries()], ["_notes", ["/_notes"]]);
});

test("a switch in place of the current entry makes none, and one back to the place before goes back", () => {
  const tab = browser("https://example.test/");
  const host = paths("/");
  host.go("_notes");
  host.go("tasks");
  host.go("mail", { replace: true });
  assert.deepEqual(tab.entries(), ["/", "/_notes", "/mail"]);
  host.go("_notes", { replace: true });
  assert.deepEqual([host.path(), tab.at()], ["_notes", 1]);
  host.go("_notes");
  assert.equal(tab.entries().length, 3);  // the place that is shown is not entered twice
});

test("a link of the workspace is followed in the page, a file of the host is left to the browser", () => {
  browser("https://example.test/");
  const host = paths("/");
  let heard = 0;
  host.onPath(() => { heard += 1; });
  const click = (href) => {
    const link = { tagName: "A", target: "", baseURI: location.href, hasAttribute: (name) => name === "href", getAttribute: () => href };
    const event = Object.assign(new Event("click", { cancelable: true }), { button: 0, composedPath: () => [link] });
    document.dispatchEvent(event);
    return event.defaultPrevented;
  };
  assert.equal(click("/_files/notes"), true);
  assert.deepEqual([host.path(), heard], ["_files/notes", 1]);
  assert.equal(click("/apps/notes/report.pdf"), false);
  assert.equal(click("/favicon.png"), false);
  assert.equal(click("https://elsewhere.test/_vault"), false);
});

test("a row or Spotlight that asks before it loads opens the place in the page, a way back as one", () => {
  browser("https://example.test/");
  const host = paths("/");
  const asked = (href, back = false) => !window.dispatchEvent(new CustomEvent("ui-open", { detail: { href, back }, cancelable: true }));
  host.go("_notes");
  assert.equal(asked("https://example.test/_notes/n/4"), true);
  assert.equal(asked("https://example.test/_notes", true), true);
  assert.equal(host.path(), "_notes");
  assert.equal(asked("https://example.test/kit/chat.js"), false);
});

test("the demo keeps its place after #/ with the same way back", () => {
  const tab = browser("https://example.test/demo/index.html");
  const host = hashes();
  host.go("_notes");
  host.go("_notes/n/1");
  host.back("_notes");
  assert.deepEqual([host.path(), host.link("_vault"), tab.entries()], ["_notes", "#/_vault", ["/demo/index.html", "/demo/index.html#/_notes", "/demo/index.html#/_notes/n/1"]]);
});
