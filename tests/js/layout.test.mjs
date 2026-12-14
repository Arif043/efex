// The arrangement of the app menu: order, folders, and what is kept when the tiles change.
import assert from "node:assert/strict";
import { test } from "node:test";
import { arranged, joined, moved, renamed, resized, withWidget, withoutWidget } from "../../web/static/js/layout.js";

const TILES = ["crm", "kanban", "_inbox", "_settings"];
const folder = (items, name = "Work") => ({ id: "f-1", name, items });

test("without anything kept the tiles stand as they come", () => {
  assert.deepEqual(arranged(null, TILES), TILES);
  assert.deepEqual(arranged("nonsense", TILES), TILES);
});

test("what was kept is brought up to the tiles there are now", () => {
  const stored = ["_settings", folder(["kanban", "gone", "crm"]), "gone-too", "kanban"];
  assert.deepEqual(arranged(stored, [...TILES, "new"]), ["_settings", folder(["kanban", "crm"]), "_inbox", "new"]);
});

test("a folder left with one tile gives it back to the menu", () => {
  assert.deepEqual(arranged([folder(["kanban", "gone"]), "crm"], TILES), ["kanban", "crm", "_inbox", "_settings"]);
  assert.deepEqual(moved([folder(["crm", "kanban"]), "_inbox"], "crm", "_inbox"), ["kanban", "crm", "_inbox"]);
});

test("a tile is put before another one or at the end", () => {
  assert.deepEqual(moved(TILES, "_settings", "crm"), ["_settings", "crm", "kanban", "_inbox"]);
  assert.deepEqual(moved(TILES, "crm"), ["kanban", "_inbox", "_settings", "crm"]);
  assert.deepEqual(moved(TILES, "crm", "crm"), ["kanban", "_inbox", "_settings", "crm"]);
});

test("a tile is put after another one, and inside its folder it stays there", () => {
  assert.deepEqual(moved(TILES, "crm", "_inbox", true), ["kanban", "_inbox", "crm", "_settings"]);
  const layout = [folder(["crm", "kanban", "_inbox"]), "_settings"];
  assert.deepEqual(moved(layout, "_inbox", "crm"), [folder(["_inbox", "crm", "kanban"]), "_settings"]);
  assert.deepEqual(moved(layout, "crm", "_inbox", true), [folder(["kanban", "_inbox", "crm"]), "_settings"]);
  assert.deepEqual(moved(layout, "crm"), [folder(["kanban", "_inbox"]), "_settings", "crm"]);
});

test("a folder is moved as a whole", () => {
  const layout = ["_inbox", folder(["crm", "kanban"]), "_settings"];
  assert.deepEqual(moved(layout, "f-1", "_inbox"), [folder(["crm", "kanban"]), "_inbox", "_settings"]);
});

test("a tile put onto a tile makes a folder of the two, onto a folder it joins it", () => {
  const made = joined(TILES, "kanban", "crm", "Work", "f-1");
  assert.deepEqual(made, [folder(["crm", "kanban"]), "_inbox", "_settings"]);
  assert.deepEqual(joined(made, "_inbox", "f-1", "Work"), [folder(["crm", "kanban", "_inbox"]), "_settings"]);
});

test("a tile changes its folder, and a folder goes into no folder", () => {
  const layout = [folder(["crm", "kanban", "_inbox"]), "_settings"];
  assert.deepEqual(joined(layout, "crm", "_settings", "Other", "f-2"), [folder(["kanban", "_inbox"]), { id: "f-2", name: "Other", items: ["_settings", "crm"] }]);
  assert.deepEqual(joined(layout, "f-1", "_settings", "x"), layout);
  assert.deepEqual(joined(layout, "crm", "crm", "x"), layout);
  assert.deepEqual(joined(layout, "crm", "nowhere", "x"), layout);
});

test("a folder takes another name", () => {
  assert.deepEqual(renamed([folder(["crm", "kanban"]), "_inbox"], "f-1", "Sales"), [folder(["crm", "kanban"], "Sales"), "_inbox"]);
});

test("a widget stays where it was put while it is there, in a size it has", () => {
  const widgets = new Map([["_:inbox", ["small", "medium"]], ["crm:due", ["medium"]]]);
  const kept = [{ id: "w-1", widget: "_:inbox", size: "medium" }, "crm", { id: "w-2", widget: "gone:x", size: "small" }, { id: "w-3", widget: "crm:due", size: "large" }];
  assert.deepEqual(arranged(kept, TILES, widgets), [{ id: "w-1", widget: "_:inbox", size: "medium" }, "crm", { id: "w-3", widget: "crm:due", size: "medium" }, "kanban", "_inbox", "_settings"]);
  assert.deepEqual(arranged(kept, TILES).filter((entry) => typeof entry !== "string"), []);  // no widget there: none is shown
});

test("a widget is added first, resized and taken away, and nothing goes into it or it into a folder", () => {
  const layout = withWidget(TILES, "_:inbox", "small", "w-1");
  assert.deepEqual(layout[0], { id: "w-1", widget: "_:inbox", size: "small" });
  assert.equal(resized(layout, "w-1", "medium")[0].size, "medium");
  assert.deepEqual(joined(layout, "crm", "w-1", "Work"), layout);
  assert.deepEqual(joined(layout, "w-1", "crm", "Work"), layout);
  assert.deepEqual(moved(layout, "w-1", "_inbox"), ["crm", "kanban", { id: "w-1", widget: "_:inbox", size: "small" }, "_inbox", "_settings"]);
  assert.deepEqual(withoutWidget(layout, "w-1"), TILES);
});
