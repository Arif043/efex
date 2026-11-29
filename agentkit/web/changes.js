// Hears from the host that an app has something new, so no page asks in a rhythm.
//
//   import { watch } from "<base>kit/changes.js";
//   const stop = watch(host.base, () => reload());   // null instead of a base: every app of the host
//
// One stream serves the whole page, however many apps stand on it and wherever each loaded this file
// from: a browser allows only a few connections to one host. The stream says where to look, not what is there.
const SHARED = Symbol.for("host.changes");
const SETTLE_MS = 120;  // several changes in a row are one look

function opened() {
  const readers = new Set();
  const all = () => readers.forEach((reader) => reader.soon());
  const source = new EventSource("/changes");
  let lost = false;
  source.onmessage = (event) => {
    const { place } = JSON.parse(event.data);
    readers.forEach((reader) => { if (reader.place === null || reader.place === place) reader.soon(); });
  };
  source.onerror = () => { lost = true; };
  source.onopen = () => { if (lost) all(); lost = false; };  // back after a gap: something may have been missed
  return { readers };
}

// base: where the app is served, e.g. "/apps/crm/". changed: called when that app has something new.
// Returns a function that stops listening.
export function watch(base, changed) {
  const stream = globalThis[SHARED] || (globalThis[SHARED] = opened());
  let timer = 0;
  const reader = { place: base === null ? null : base.replace(/^\/|\/$/g, ""),
    soon: () => { clearTimeout(timer); timer = setTimeout(changed, SETTLE_MS); } };
  stream.readers.add(reader);
  return () => { clearTimeout(timer); stream.readers.delete(reader); };
}
