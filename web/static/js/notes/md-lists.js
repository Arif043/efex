// Lists of a note: items with "-", "*", "+" or a number, a list inside an item by indenting it, and
// tasks ("- [ ]", "- [x]"). A line indented under an item continues that item.
import { inline } from "./md-inline.js";

const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const MORE = /^\s{2,}\S/;
const TASK = /^\[([ xX])\]\s+(.*)$/;

function entry(found, top) {
  const [task, number] = [found[3].match(TASK), parseInt(found[2], 10)];
  return { indent: Math.max(found[1].length, top ? top.indent : 0), ordered: !Number.isNaN(number), start: Number.isNaN(number) ? 1 : number,
    task: task ? task[1] !== " " : null, text: task ? task[2] : found[3] };
}

function entries(lines) {
  const all = [];
  for (const line of lines) {
    const found = line.replace(/\t/g, "    ").match(ITEM);
    if (found) all.push(entry(found, all[0]));
    else all.at(-1).text += ` ${line.trim()}`;
  }
  return all;
}

// The list that begins at at.i, with every list that lies deeper inside its items.
function level(all, at, indent) {
  const list = { type: "list", ordered: all[at.i].ordered, start: all[at.i].start, items: [] };
  while (at.i < all.length && all[at.i].indent >= indent) {
    const next = all[at.i];
    if (next.indent > indent) { list.items.at(-1).lists.push(level(all, at, next.indent)); continue; }
    list.items.push({ task: next.task, children: inline(next.text), lists: [] });
    at.i += 1;
  }
  return list;
}

// Takes the list that begins in lines[at], or nothing.
export function list(lines, at) {
  if (!ITEM.test(lines[at])) return null;
  let end = at;
  while (end < lines.length && (ITEM.test(lines[end]) || MORE.test(lines[end]))) end += 1;
  const all = entries(lines.slice(at, end));
  return { block: level(all, { i: 0 }, all[0].indent), next: end };
}
