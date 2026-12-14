// The pages of the app menu, as on a phone: a page is as large as the screen, and what does not fit on it goes on
// to the next one. The arrangement (layout.js) is one list; here it is laid out on pages of a grid of cells. A
// tile or a folder takes one cell, a widget 2×2, 4×2 or 4×4. Where a person placed an entry it stays, gaps beside
// it and all (spots, laid); what was never placed takes the first free place, from the top left of the first
// page. Before anything was placed, the order alone lays them out (paged), and a break begins a new page.
import { idOf, isBreak, isWidget } from "./layout.js";

const CELLS = { small: [2, 2], medium: [4, 2], large: [4, 4] };

// The cells an entry takes, as [columns, rows], never more than a page has.
export function cellsOf(entry, columns, rows) {
  const [wide, high] = isWidget(entry) ? CELLS[entry.size] || CELLS.small : [1, 1];
  return [Math.min(wide, columns), Math.min(high, rows)];
}

// The pages: [{ entries: [{ entry, column, row, wide, high }] }], places counted from 0. Always at least one page.
// An entry takes the first page where it fits, from the page its break began on: so tiles after a widget that
// went on to the next page fill the gap it left, as on a phone.
export function paged(layout, columns, rows) {
  const pages = [];
  let floor = 0;  // the first page an entry may take: the one the last break began
  const open = () => pages.push({ entries: [], taken: Array.from({ length: rows }, () => Array(columns).fill(false)) });
  const fits = (taken, column, row, wide, high) => {
    for (let y = row; y < row + high; y += 1) for (let x = column; x < column + wide; x += 1) if (taken[y][x]) return false;
    return true;
  };
  const free = (taken, wide, high) => {
    for (let row = 0; row + high <= rows; row += 1) for (let column = 0; column + wide <= columns; column += 1) if (fits(taken, column, row, wide, high)) return [column, row];
    return null;
  };
  open();
  for (const entry of layout) {
    if (isBreak(entry)) {
      if (pages.at(-1).entries.length) open();
      floor = pages.length - 1;
      continue;
    }
    const [wide, high] = cellsOf(entry, columns, rows);
    let page = pages.slice(floor).find((one) => free(one.taken, wide, high));
    if (!page) {
      open();
      page = pages.at(-1);
    }
    const [column, row] = free(page.taken, wide, high);
    for (let y = row; y < row + high; y += 1) for (let x = column; x < column + wide; x += 1) page.taken[y][x] = true;
    page.entries.push({ entry, column, row, wide, high });
  }
  return pages.map(({ entries }) => ({ entries }));
}

// How many cells fit: columns across `width`, rows down `height`. A phone has four columns; a wider window as many
// as fit, at least four. At least two rows; a widget higher than a page is cut to its height (cellsOf).
export function grid(width, height, measure) {
  const { cell, row, gapX, gapY, wide } = measure;
  const columns = wide ? Math.max(4, Math.floor((width + gapX) / (cell + gapX))) : 4;
  const rows = Math.max(2, Math.floor((height + gapY) / (row + gapY)));
  return { columns, rows };
}


const board = (columns, rows) => ({ entries: [], taken: Array.from({ length: rows }, () => Array(columns).fill(false)) });
const fits = (taken, column, row, wide, high) => {
  for (let y = row; y < row + high; y += 1) for (let x = column; x < column + wide; x += 1) if (!taken[y] || taken[y][x] !== false) return false;
  return true;
};
const take = (page, entry, column, row, wide, high) => {
  for (let y = row; y < row + high; y += 1) for (let x = column; x < column + wide; x += 1) page.taken[y][x] = true;
  page.entries.push({ entry, column, row, wide, high });
};
// Every place on a page an entry of this size fits, from the top left.
function* free(taken, wide, high) {
  for (let row = 0; row + high <= taken.length; row += 1) for (let column = 0; column + wide <= taken[0].length; column += 1) if (fits(taken, column, row, wide, high)) yield [column, row];
}

// The pages with every entry where it was placed (spots: { id: { page, column, row } }), as paged gives them. An
// entry whose spot does not fit this grid, or is taken already, and one that has none, takes the first free place
// from the first page on, or a new page. A page left empty is gone, and the pages after it come forward.
export function laid(layout, spots, columns, rows) {
  if (!spots || !Object.keys(spots).length) return paged(layout, columns, rows);
  const pages = [];
  const rest = [];
  for (const entry of layout.filter((one) => !isBreak(one))) {
    const spot = spots[idOf(entry)];
    const [wide, high] = cellsOf(entry, columns, rows);
    if (spot && spot.page >= 0) {
      while (pages.length <= spot.page) pages.push(board(columns, rows));
      if (fits(pages[spot.page].taken, spot.column, spot.row, wide, high)) {
        take(pages[spot.page], entry, spot.column, spot.row, wide, high);
        continue;
      }
    }
    rest.push(entry);
  }
  for (const entry of rest) {
    const [wide, high] = cellsOf(entry, columns, rows);
    let page = pages.find((one) => !free(one.taken, wide, high).next().done);
    if (!page) pages.push(page = board(columns, rows));
    const [column, row] = free(page.taken, wide, high).next().value;
    take(page, entry, column, row, wide, high);
  }
  const shown = pages.filter((page) => page.entries.length).map(({ entries }) => ({ entries }));
  return shown.length ? shown : [{ entries: [] }];
}

// Where every entry of the pages stands: the spots they keep.
export const spotsOf = (pages) => Object.fromEntries(pages.flatMap((page, number) => page.entries.map(({ entry, column, row }) => [idOf(entry), { page: number, column, row }])));

// The spots once the entry `id` is put at target ({ page, column, row }, its top left): what stood in its way goes
// to the free place nearest to where it stood on that page, or else to the first free place of a later page.
export function put(layout, spots, id, target, columns, rows) {
  const sized = (entry) => cellsOf(entry, columns, rows);
  const entry = layout.find((one) => idOf(one) === id) || id;
  const [wide, high] = sized(entry);
  const spot = { page: target.page, column: Math.max(0, Math.min(columns - wide, target.column)), row: Math.max(0, Math.min(rows - high, target.row)) };
  const next = spotsOf(laid(layout, spots, columns, rows));
  delete next[id];
  const placed = layout.filter((one) => !isBreak(one) && idOf(one) !== id && next[idOf(one)]);
  const covers = (one, other, [w1, h1], [w2, h2]) => one.page === other.page && one.column < other.column + w2 && other.column < one.column + w1
    && one.row < other.row + h2 && other.row < one.row + h1;
  const pushed = placed.filter((one) => covers(next[idOf(one)], spot, sized(one), [wide, high]));
  for (const one of pushed) delete next[idOf(one)];
  next[id] = spot;
  const takenOn = (page) => {
    const sheet = board(columns, rows);
    for (const one of layout) {
      const at = next[idOf(one)];
      if (at && at.page === page && !isBreak(one)) take(sheet, one, at.column, at.row, ...sized(one));
    }
    return sheet.taken;
  };
  const pages = Math.max(...Object.values(next).map((at) => at.page)) + 1;
  for (const one of pushed) {
    const was = spotsOf(laid(layout, spots, columns, rows))[idOf(one)];
    const [w, h] = sized(one);
    const near = [...free(takenOn(spot.page), w, h)].sort((a, b) => Math.hypot(a[0] - was.column, a[1] - was.row) - Math.hypot(b[0] - was.column, b[1] - was.row))[0];
    if (near) {
      next[idOf(one)] = { page: spot.page, column: near[0], row: near[1] };
      continue;
    }
    for (let page = spot.page + 1; ; page += 1) {
      const first = page < pages ? free(takenOn(page), w, h).next().value : [0, 0];
      if (first) {
        next[idOf(one)] = { page, column: first[0], row: first[1] };
        break;
      }
    }
  }
  return spotsOf(laid(layout, next, columns, rows));
}

// The first free place of a page for an entry, or null.
export function roomOn(layout, spots, page, entry, columns, rows) {
  const sheet = laid(layout, spots, columns, rows)[page];
  if (!sheet) return [0, 0];
  const taken = board(columns, rows);
  for (const one of sheet.entries) take(taken, one.entry, one.column, one.row, one.wide, one.high);
  return free(taken.taken, ...cellsOf(entry, columns, rows)).next().value || null;
}
