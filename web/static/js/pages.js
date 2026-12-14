// The pages of the app menu, as on a phone: a page is as large as the screen, and what does not fit on it goes on
// to the next one. The arrangement (layout.js) is one list; here it is laid out on pages of a grid of cells. A
// tile or a folder takes one cell, a widget 2×2, 4×2 or 4×4. Each entry takes the first place on its page that is
// free, from the top left, so tiles fill the gaps beside a widget. A break begins a new page.
import { idOf, isBreak, isFolder, isWidget, tidy, toPage } from "./layout.js";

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

// Where a carried tile or widget goes: as near as it can to the cell it is held over (target: { page, column, row },
// its top left). The order stays one list, so every place in it is tried and the one that puts it nearest that
// cell wins: first on the page, then in rows, then in columns; between equals the one that moves the fewest of
// the others. Held over the page beyond the last one, it begins a new page.
export function nearest(layout, id, target, columns, rows) {
  const before = paged(layout, columns, rows);
  if (target.page >= before.length) return toPage(layout, id, null);
  const entry = layout.find((held) => idOf(held) === id) || id;
  const rest = layout.filter((held) => idOf(held) !== id).map((held) => (isFolder(held) ? { ...held, items: held.items.filter((one) => one !== id) } : held));
  const stood = new Map(before.flatMap((page, number) => page.entries.map((one) => [idOf(one.entry), `${number}:${one.column}:${one.row}`])));
  let best = null;
  for (let at = 0; at <= rest.length; at += 1) {
    const tried = tidy([...rest.slice(0, at), entry, ...rest.slice(at)]);
    const pages = paged(tried, columns, rows);
    const number = pages.findIndex((page) => page.entries.some((one) => idOf(one.entry) === id));
    const { column, row } = pages[number].entries.find((one) => idOf(one.entry) === id);
    const moved = pages.flatMap((page, n) => page.entries.filter((one) => idOf(one.entry) !== id && stood.get(idOf(one.entry)) !== `${n}:${one.column}:${one.row}`)).length;
    const score = Math.abs(number - target.page) * 1e6 + Math.abs(row - target.row) * 1e4 + Math.abs(column - target.column) * 1e2 + moved;
    if (!best || score < best.score) best = { score, tried };
  }
  return best.tried;
}
