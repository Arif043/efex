// What Markdown says, as plain data: the blocks of a text and the spans inside a line. Nothing here draws;
// markdown.js does. Headings, lists inside lists, tables, quotes, rules, code, bold, italic, struck words, links.

// The rule that stands first wins: code keeps its stars, a link its underscores.
const SPAN = /(`[^`]+`|\*\*[^*]+\*\*|~~[^~]+~~|\[[^\][]+\]\([^()\s]+\)|https?:\/\/[^\s<>]*[^\s<>.,;:!?)\]"'*_]|\*[^*\s](?:[^*]*[^*\s])?\*|(?<![\p{L}\p{N}_])_[^_\s](?:[^_]*[^_\s])?_(?![\p{L}\p{N}_]))/u;
const SAFE = /^(https?:\/\/|mailto:)/i;  // a link leads to the web or to mail, nowhere else

function span(part) {
  const within = (type, cut) => ({ type, children: spans(part.slice(cut, -cut)) });
  if (part.startsWith("`")) return { type: "code", text: part.slice(1, -1) };
  if (part.startsWith("**")) return within("strong", 2);
  if (part.startsWith("~~")) return within("strike", 2);
  if (/^https?:\/\//.test(part)) return { type: "link", href: part, children: [part] };
  const link = part.match(/^\[([^\][]+)\]\(([^()\s]+)\)$/);
  if (link) return SAFE.test(link[2]) ? { type: "link", href: link[2], children: spans(link[1]) } : part;
  return within("em", 1);
}

// A line as its spans: strings, and { type, children | text | href }.
export function spans(text) {
  return String(text ?? "").split(SPAN).map((part, index) => (index % 2 ? span(part) : part)).filter(Boolean);
}

const FENCE = /^\s*```/, HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/, RULE = /^\s*([-*_])(\s*\1){2,}\s*$/, QUOTE = /^\s*>\s?/;
const ITEM = /^(\s*)(?:[-*+]|(\d+)[.)])\s+(.*)$/;
const DIVIDER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

const cells = (line) => line.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));
const tabled = (lines, i) => lines[i].includes("|") && i + 1 < lines.length && lines[i + 1].includes("|") && DIVIDER.test(lines[i + 1]);

function kind(lines, i) {
  const line = lines[i];
  if (!line.trim()) return "blank";
  if (FENCE.test(line)) return "code";
  if (HEADING.test(line)) return "heading";
  if (RULE.test(line)) return "rule";
  if (QUOTE.test(line)) return "quote";
  if (tabled(lines, i)) return "table";
  return ITEM.test(line) ? "list" : "p";
}

// One list from the line it begins in: its items, each with the lists that stand deeper below it. A line that
// is no item goes on with the item before it. It ends where a line stands further left or counts differently.
function listed(lines, start) {
  const first = lines[start].match(ITEM), indent = first[1].length, ordered = first[2] !== undefined, items = [];
  let i = start;
  while (i < lines.length) {
    const found = lines[i].match(ITEM);
    if (!found) {
      items[items.length - 1].text += `\n${lines[i].trim()}`;
      i += 1;
    } else if (found[1].length > indent) {
      const inner = listed(lines, i);
      items[items.length - 1].lists.push(inner.block);
      i = inner.next;
    } else if (found[1].length < indent || (found[2] !== undefined) !== ordered) {
      break;
    } else {
      items.push({ text: found[3], lists: [] });
      i += 1;
    }
  }
  return { block: { type: "list", ordered, start: Number(first[2] || 1), items }, next: i };
}

// The lines of the lists that begin here: items, what goes on with an item (indented), and an empty line between two items.
function listLines(lines, start) {
  const taken = [];
  let i = start;
  for (; i < lines.length; i += 1) {
    const item = ITEM.test(lines[i]), between = !lines[i].trim() && i + 1 < lines.length && ITEM.test(lines[i + 1]);
    if (!item && !between && !(/^\s{2,}\S/.test(lines[i]) && kind(lines, i) === "p")) break;
    if (!between) taken.push(lines[i]);
  }
  return { taken, next: i };
}

const READ = {
  code(lines, i) {
    let end = i + 1;
    while (end < lines.length && !FENCE.test(lines[end])) end += 1;
    return { blocks: [{ type: "code", text: lines.slice(i + 1, end).join("\n") }], next: end + 1 };
  },
  heading(lines, i) {
    const [, marks, text] = lines[i].match(HEADING);
    return { blocks: [{ type: "heading", level: marks.length, text }], next: i + 1 };
  },
  rule: (lines, i) => ({ blocks: [{ type: "rule" }], next: i + 1 }),
  quote(lines, i) {
    let end = i;
    while (end < lines.length && QUOTE.test(lines[end])) end += 1;
    return { blocks: [{ type: "quote", blocks: parse(lines.slice(i, end).map((line) => line.replace(QUOTE, ""))) }], next: end };
  },
  table(lines, i) {
    const side = (cell) => (cell.endsWith(":") ? (cell.startsWith(":") ? "center" : "right") : "");
    let end = i + 2;
    while (end < lines.length && lines[end].trim() && lines[end].includes("|")) end += 1;
    return { blocks: [{ type: "table", head: cells(lines[i]), align: cells(lines[i + 1]).map(side), rows: lines.slice(i + 2, end).map(cells) }], next: end };
  },
  list(lines, i) {
    const { taken, next } = listLines(lines, i), blocks = [];
    for (let at = 0; at < taken.length;) {
      const found = listed(taken, at);
      blocks.push(found.block);
      at = found.next;
    }
    return { blocks, next };
  },
  p(lines, i) {
    let end = i + 1;
    while (end < lines.length && kind(lines, end) === "p") end += 1;
    return { blocks: [{ type: "p", lines: lines.slice(i, end).map((line) => line.trim()) }], next: end };
  },
};

function parse(lines) {
  const blocks = [];
  for (let i = 0; i < lines.length;) {
    const type = kind(lines, i);
    const read = type === "blank" ? { blocks: [], next: i + 1 } : READ[type](lines, i);
    blocks.push(...read.blocks);
    i = read.next;
  }
  return blocks;
}

// A text as its blocks: { type: "p" | "heading" | "list" | "table" | "quote" | "code" | "rule", … }.
export const blocks = (text) => parse(String(text ?? "").split("\n"));
