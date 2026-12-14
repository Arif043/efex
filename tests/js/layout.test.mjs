// The arrangement of the app menu: order, folders, and what is kept when the tiles change.
import assert from "node:assert/strict";
import { test } from "node:test";
import { arranged, joined, moved, renamed, resized, toPage, withWidget, withoutWidget } from "../../web/static/js/layout.js";
import { grid, laid, paged, put } from "../../web/static/js/pages.js";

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
  const layout = withWidget(TILES, "_:inbox", "small", null, "w-1");
  assert.deepEqual(layout[0], { id: "w-1", widget: "_:inbox", size: "small" });
  assert.equal(resized(layout, "w-1", "medium")[0].size, "medium");
  assert.deepEqual(joined(layout, "crm", "w-1", "Work"), layout);
  assert.deepEqual(joined(layout, "w-1", "crm", "Work"), layout);
  assert.deepEqual(moved(layout, "w-1", "_inbox"), ["crm", "kanban", { id: "w-1", widget: "_:inbox", size: "small" }, "_inbox", "_settings"]);
  assert.deepEqual(withoutWidget(layout, "w-1"), TILES);
});

test("a widget a person chose goes first on the page in sight", () => {
  assert.deepEqual(withWidget(TILES, "_:inbox", "small", "_inbox", "w-1"), ["crm", "kanban", { id: "w-1", widget: "_:inbox", size: "small" }, "_inbox", "_settings"]);
});

const gap = { id: "b-1", break: true };

test("a page of its own begins with a break, and an empty page is gone", () => {
  assert.deepEqual(toPage(TILES, "crm", null, "b-1"), ["kanban", "_inbox", "_settings", gap, "crm"]);
  assert.deepEqual(toPage([...TILES.slice(1), gap, "crm"], "crm", "kanban"), ["kanban", "crm", "_inbox", "_settings"]);
  const other = { id: "b-2", break: true };
  assert.deepEqual(arranged([gap, "crm", other, { id: "b-3", break: true }, "kanban", "_inbox", "_settings"], TILES), ["crm", other, "kanban", "_inbox", "_settings"]);
});

const where = (pages) => pages.map((page) => page.entries.map(({ entry, column, row }) => `${typeof entry === "string" ? entry : entry.id}@${column},${row}`));

test("entries are laid out on pages, tiles filling the gaps beside a widget, and what does not fit goes on", () => {
  const tiles = Array.from({ length: 9 }, (_, n) => `t${n}`);
  const widget = { id: "w", widget: "_:inbox", size: "small" };
  assert.deepEqual(where(paged([widget, ...tiles], 4, 3)), [
    ["w@0,0", "t0@2,0", "t1@3,0", "t2@2,1", "t3@3,1", "t4@0,2", "t5@1,2", "t6@2,2", "t7@3,2"], ["t8@0,0"]]);
  assert.deepEqual(where(paged(["a", gap, "b"], 4, 3)), [["a@0,0"], ["b@0,0"]]);
  const medium = (id) => ({ id, widget: "x", size: "medium" });
  assert.deepEqual(where(paged([medium("m1"), "k", medium("m2"), "a", "b", gap, "c"], 6, 3)), [["m1@0,0", "k@4,0", "a@5,0", "b@4,1"], ["m2@0,0"], ["c@0,0"]]);
  assert.deepEqual(where(paged([], 4, 3)), [[]]);
  const large = paged([{ id: "l", widget: "x", size: "large" }], 4, 3)[0].entries[0];
  assert.deepEqual([large.wide, large.high], [4, 3]);  // never larger than a page
});

test("a phone has four columns, a wider window as many as fit", () => {
  const measure = { cell: 112, row: 100, gapX: 12, gapY: 34, wide: true };
  assert.deepEqual(grid(760, 600, measure), { columns: 6, rows: 4 });
  assert.deepEqual(grid(760, 456, measure), { columns: 6, rows: 3 });
  assert.deepEqual(grid(760, 50, measure), { columns: 6, rows: 2 });
  assert.deepEqual(grid(343, 700, { ...measure, wide: false, row: 88, gapY: 26 }), { columns: 4, rows: 6 });
});

test("an entry stays where it was placed, gaps and all; what was never placed takes the first free place", () => {
  const widget = { id: "w", widget: "x", size: "small" };
  const spots = { a: { page: 0, column: 3, row: 2 }, w: { page: 1, column: 2, row: 0 } };
  assert.deepEqual(where(laid([widget, "a", "b", "c"], spots, 4, 3)), [["a@3,2", "b@0,0", "c@1,0"], ["w@2,0"]]);
  // a spot beyond the grid, or one taken already, is not kept here: it takes a free place
  assert.deepEqual(where(laid(["a", "b"], { a: { page: 0, column: 5, row: 0 }, b: { page: 0, column: 0, row: 0 } }, 4, 3)), [["b@0,0", "a@1,0"]]);
  // a page left empty is gone
  assert.deepEqual(where(laid(["a"], { a: { page: 2, column: 1, row: 1 } }, 4, 3)), [["a@1,1"]]);
});

test("put sets an entry where it is held and what was there makes room nearby", () => {
  const widget = { id: "w", widget: "x", size: "small" };
  const tiles = ["a", "b", "c", "d"];
  // into a gap: nothing else moves
  assert.deepEqual(where(laid(tiles, put(tiles, {}, "a", { page: 0, column: 2, row: 2 }, 4, 3), 4, 3)), [["a@2,2", "b@1,0", "c@2,0", "d@3,0"]]);
  // a widget over tiles: they go to the free places nearest where they stood
  const spots = put([widget, ...tiles], { w: { page: 0, column: 0, row: 1 }, a: { page: 0, column: 0, row: 0 }, b: { page: 0, column: 1, row: 0 },
    c: { page: 0, column: 2, row: 0 }, d: { page: 0, column: 3, row: 0 } }, "w", { page: 0, column: 2, row: 0 }, 4, 3);
  assert.deepEqual(spots.w, { page: 0, column: 2, row: 0 });
  assert.deepEqual([spots.c, spots.d].map((at) => at.page), [0, 0]);
  assert.ok([spots.c, spots.d].every((at) => !(at.column >= 2 && at.row <= 1)));
  // a full page sends what is pushed on to the next one
  const full = ["a", "b", "c", "d", "e", "f"];
  assert.deepEqual(put([...full, widget], {}, "w", { page: 0, column: 0, row: 0 }, 2, 3).a, { page: 1, column: 0, row: 0 });
  // to the page beyond the last one
  assert.deepEqual(put(tiles, {}, "a", { page: 1, column: 1, row: 1 }, 4, 3).a, { page: 1, column: 1, row: 1 });
});
