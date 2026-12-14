// How the tiles of the app menu are arranged: in which order, and which of them lie in a folder. As on a
// phone the arrangement belongs to the device: this browser keeps it, like the wallpaper and the dock.
//
// An arrangement is a list. An entry is the name of a tile, a folder, or a widget (widget.js):
//
//   [{ id: "w-k3y", widget: "_:inbox", size: "small" }, "shop", { id: "f-k3x", name: "Work", items: ["board", "mail"] }, "_inbox", …]
//
// A widget names its app and itself ("_" is the workspace) and the size it is shown in. Every function gives
// back a new arrangement. A folder holds tiles only, and at least two: one that is left with a single tile gives
// it back to the menu. Nothing goes into a widget, and a widget into no folder.
const KEY = "aios.home";

export const isFolder = (entry) => typeof entry === "object" && entry !== null && Array.isArray(entry.items);
export const isWidget = (entry) => typeof entry === "object" && entry !== null && typeof entry.widget === "string";
export const idOf = (entry) => (isFolder(entry) || isWidget(entry) ? entry.id : entry);
const tidy = (layout) => layout.flatMap((entry) => (isFolder(entry) && entry.items.length < 2 ? entry.items : [entry]));
// The arrangement without the tile or the folder of this name, wherever it lies.
const without = (layout, id) => layout.filter((entry) => idOf(entry) !== id)
  .map((entry) => (isFolder(entry) ? { ...entry, items: entry.items.filter((held) => held !== id) } : entry));
const sound = (entry) => isFolder(entry) && typeof entry.id === "string";

// What was kept, brought up to the tiles there are now: each of them once, a new one at the end, what is gone left out.
// widgets: the widgets there are now, as "app:name" with their sizes; one whose app or itself is gone is left out,
// one in a size it no longer has takes its first. A widget is never added by itself: a person chooses it.
export function arranged(stored, ids, widgets = new Map()) {
  const known = new Set(ids);
  const seen = new Set();
  const once = (id) => typeof id === "string" && known.has(id) && !seen.has(id) && Boolean(seen.add(id));
  const sized = (entry) => ({ ...entry, size: widgets.get(entry.widget).includes(entry.size) ? entry.size : widgets.get(entry.widget)[0] });
  const kept = (Array.isArray(stored) ? stored : [])
    .filter((entry) => sound(entry) || typeof entry === "string" || (isWidget(entry) && typeof entry.id === "string" && widgets.has(entry.widget)))
    .map((entry) => (isWidget(entry) ? sized(entry) : isFolder(entry) ? { id: entry.id, name: String(entry.name || ""), items: entry.items.filter(once) } : entry))
    .filter((entry) => isFolder(entry) || isWidget(entry) || once(entry));
  return tidy([...kept, ...ids.filter((id) => !seen.has(id))]);
}

// The list with the entry put before the one called `beside`, or after it; without such a one, at the end.
function placed(list, entry, beside, after) {
  const found = list.findIndex((held) => idOf(held) === beside);
  const at = found < 0 ? list.length : found + (after ? 1 : 0);
  return [...list.slice(0, at), entry, ...list.slice(at)];
}

// Puts a tile or a folder beside another entry: before it, or after it; without one, at the end of the menu.
// Beside a tile of its own folder it stays in that folder; anywhere else a tile leaves its folder.
export function moved(layout, id, beside = null, after = false) {
  const home = layout.find((entry) => isFolder(entry) && id !== beside && entry.items.includes(id) && entry.items.includes(beside));
  if (home) return layout.map((entry) => (entry === home ? { ...entry, items: placed(entry.items.filter((held) => held !== id), id, beside, after) } : entry));
  return tidy(placed(without(layout, id), layout.find((entry) => idOf(entry) === id) || id, beside, after));
}

// Puts a tile onto another entry of the menu: into that folder, or with that tile into a new folder called `name`.
export function joined(layout, id, onto, name, folderId = `f-${Date.now().toString(36)}`) {
  const target = layout.find((entry) => idOf(entry) === onto);
  const carried = layout.find((entry) => idOf(entry) === id);
  if (id === onto || target === undefined || isWidget(target) || isFolder(carried) || isWidget(carried)) return layout;
  const into = (entry) => (isFolder(entry) ? { ...entry, items: [...entry.items, id] } : { id: folderId, name, items: [entry, id] });
  return tidy(without(layout, id).map((entry) => (idOf(entry) === onto ? into(entry) : entry)));
}

// A widget a person chose goes first, as on a phone; another size, or taken away.
export const withWidget = (layout, widget, size, id = `w-${Date.now().toString(36)}`) => [{ id, widget, size }, ...layout];
export const resized = (layout, id, size) => layout.map((entry) => (isWidget(entry) && entry.id === id ? { ...entry, size } : entry));
export const withoutWidget = (layout, id) => layout.filter((entry) => !(isWidget(entry) && entry.id === id));

export const renamed = (layout, id, name) => layout.map((entry) => (isFolder(entry) && entry.id === id ? { ...entry, name } : entry));

export function kept() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export const keep = (layout) => localStorage.setItem(KEY, JSON.stringify(layout));
