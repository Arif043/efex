// The words of one line of a note, read into a tree: plain text as strings, everything else as
// { type, … }. Nothing here draws; markdown.js does. The rule that begins first in the text wins,
// and of two that begin at the same place the one named first.
const SAFE = /^(https?:\/\/|mailto:)/i;

// What [[Title#heading|label]] names: the note, and the words shown for it.
export function target(text) {
  const [to, label] = text.split("|");
  return { title: to.split(/[#^]/)[0].trim().replace(/\s+/g, " "), label: (label || to).trim() };
}

const inside = (type) => (found) => ({ type, children: inline(found[1] ?? found[2]) });
const linked = (found) => (SAFE.test(found[2]) ? { type: "link", href: found[2], children: inline(found[1]) } : found[0]);

const RULES = [
  [/\\([\\`*_{}[\]()#+\-.!~|=>])/, (found) => found[1]],
  [/`([^`]+)`/, (found) => ({ type: "code", text: found[1] })],
  [/!\[\[([^\]]+)\]\]/, (found) => ({ type: "embed", ...target(found[1]) })],
  [/\[\[([^\]]+)\]\]/, (found) => ({ type: "wiki", ...target(found[1]) })],
  [/!\[([^\]]*)\]\(([^\s)]+)\)/, (found) => ({ type: "image", alt: found[1], src: found[2] })],
  [/\[((?:[^\]\\]|\\.)+)\]\(([^\s)]+)\)/, linked],
  [/\[\^([^\]\s]+)\]/, (found) => ({ type: "footref", id: found[1] })],
  [/\*\*\*(?=\S)(.+?)(?<=\S)\*\*\*/, (found) => ({ type: "strong", children: [{ type: "em", children: inline(found[1]) }] })],
  [/\*\*(?=\S)(.+?)(?<=\S)\*\*|__(?=\S)(.+?)(?<=\S)__/, inside("strong")],
  [/~~(?=\S)(.+?)(?<=\S)~~/, inside("strike")],
  [/==(?=\S)(.+?)(?<=\S)==/, inside("mark")],
  [/\*(?=\S)(.+?)(?<=\S)\*|(?<!\w)_(?=\S)(.+?)(?<=\S)_(?!\w)/, inside("em")],
  [/https?:\/\/[^\s<>]*[^\s<>.,;:!?)\]]/, (found) => ({ type: "link", href: found[0], children: [found[0]] })],
  [/(?<![\w/#&])#([A-Za-zÀ-ɏ][\wÀ-ɏ/-]*)/, (found) => ({ type: "tag", name: found[1] })],
];

function first(text) {
  let best = null;
  for (const [pattern, make] of RULES) {
    const found = pattern.exec(text);
    if (found && (!best || found.index < best.found.index)) best = { found, make };
  }
  return best;
}

// Strings that stand side by side become one.
const joined = (parts) => parts.reduce((all, part) => {
  if (typeof part === "string" && typeof all.at(-1) === "string") all[all.length - 1] += part;
  else all.push(part);
  return all;
}, []);

export function inline(text) {
  const parts = [];
  let rest = text;
  while (rest) {
    const hit = first(rest);
    if (!hit) { parts.push(rest); break; }
    if (hit.found.index) parts.push(rest.slice(0, hit.found.index));
    parts.push(hit.make(hit.found));
    rest = rest.slice(hit.found.index + hit.found[0].length);
  }
  return joined(parts);
}
