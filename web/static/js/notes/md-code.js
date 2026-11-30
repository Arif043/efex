// Code in a note, cut into pieces by what they are: comment, string, number, keyword, constant, type, call
// (a function that is called or defined), meta (a decorator), name (a key or a tag), or plain. Each language says only what its comments and strings look like and which words it
// keeps for itself; one reader does the rest. A language that is not known here stays plain.
const QUOTED = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/;
const TICKED = /`(?:\\.|[^`\\])*`/;
const NUMBER = /\b0x[\da-f]+\b|\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?\b/;
const WORD = /[A-Za-z_$][\w$]*/;
const HASH = /#.*/;
const SLASHES = /\/\/.*|\/\*[\s\S]*?\*\//;
const NEVER = /(?!)/;

const any = (...patterns) => new RegExp(patterns.map((pattern) => pattern.source).join("|"));
const words = (list) => new Set(list.split(" "));
const curly = (list) => ({ typed: true, comment: SLASHES, string: QUOTED, words: words(list) });

const SCRIPT = "async await break case catch class const continue default delete do else export extends false finally for from function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while yield";
const LANGUAGES = {
  python: { typed: true, comment: HASH, string: any(/"""[\s\S]*?"""|'''[\s\S]*?'''/, QUOTED),
    words: words("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield") },
  javascript: { typed: true, comment: SLASHES, string: any(QUOTED, TICKED), words: words(SCRIPT) },
  typescript: { typed: true, comment: SLASHES, string: any(QUOTED, TICKED), words: words(`${SCRIPT} abstract any as boolean declare enum implements interface keyof namespace never number private protected public readonly string type unknown`) },
  json: { comment: NEVER, string: QUOTED, name: /"(?:\\.|[^"\\\n])*"(?=\s*:)/, words: words("true false null") },
  yaml: { comment: HASH, string: QUOTED, name: /^[ \t]*(?:- )*[\w.-]+(?=:(?:\s|$))/, words: words("true false null yes no") },
  bash: { comment: HASH, string: QUOTED, words: words("case do done echo elif else esac exit export fi for function if in local return then unset until while") },
  sql: { comment: any(/--.*/, /\/\*[\s\S]*?\*\//), string: QUOTED, fold: true,
    words: words("add alter and as asc begin by case commit create delete desc distinct drop else end exists from group having in index inner insert into is join key left like limit not null on or order outer primary references right rollback select set table then union unique update values view when where") },
  css: { comment: /\/\*[\s\S]*?\*\//, string: QUOTED, name: /[\w-]+(?=\s*:)/, words: words("important") },
  html: { comment: /<!--[\s\S]*?-->/, string: QUOTED, name: /<\/?[\w-]+|\/?>/, words: words("") },
  go: curly("break case chan const continue default defer else fallthrough false for func go goto if import interface map nil package range return select struct switch true type var"),
  rust: curly("as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while"),
  java: curly("abstract boolean break case catch char class const continue default do double else enum extends false final finally float for if implements import instanceof int interface long new null package private protected public return static super switch this throw throws true try void while"),
  c: curly("auto bool break case char class const continue default delete do double else enum extern false float for if include inline int long namespace new nullptr private public return short signed sizeof static struct switch template this true typedef union unsigned using virtual void while"),
  php: { typed: true, comment: any(SLASHES, HASH), string: QUOTED, words: words("abstract array as break case catch class const continue default echo else elseif extends false final finally fn for foreach function if implements interface namespace new null private protected public return static switch throw true try use while") },
  dart: curly("abstract as async await break case catch class const continue default do else enum extends false final finally for if implements import in is late mixin new null required return static super switch this throw true try var void while with"),
};
const ALSO = { py: "python", js: "javascript", jsx: "javascript", mjs: "javascript", ts: "typescript", tsx: "typescript", yml: "yaml", sh: "bash", shell: "bash", zsh: "bash",
  xml: "html", svg: "html", scss: "css", golang: "go", rs: "rust", kotlin: "java", "c++": "c", cpp: "c", h: "c" };

// Words every language here means the same by: values that are fixed, and the kinds of values.
const FIXED = words("true false null none nil undefined nullptr yes no");
const TYPES = words("any bool boolean byte bytes char dict double float int list long map number object set str string tuple uint void");
const KINDS = ["comment", "name", "string", "number", "meta", "call", "word"];

// One pattern for the whole language; what comes first in KINDS wins where two would fit.
function reader(language) {
  const parts = { comment: language.comment, string: language.string, name: language.name || NEVER, number: NUMBER,
    meta: language.typed ? /@[\w.]+/ : NEVER, call: /[A-Za-z_$][\w$]*(?=\()/, word: WORD };
  return new RegExp(KINDS.map((kind) => `(?<${kind}>${parts[kind].source})`).join("|"), language.fold ? "gim" : "gm");
}

// What a word is: one the language keeps (a fixed value or a keyword), a function that is called, a type
// (named so, or written with a capital), a constant in capitals, or just a word.
function word(text, called, language) {
  const same = language.fold ? text.toLowerCase() : text;
  if (language.words.has(same)) return FIXED.has(same.toLowerCase()) ? "constant" : "keyword";
  if (!language.typed) return called && !language.name ? "call" : "";
  if (TYPES.has(text) || /^[A-Z][A-Za-z0-9]*[a-z]/.test(text)) return "type";
  if (/^[A-Z][A-Z0-9_]+$/.test(text)) return "constant";
  return called ? "call" : "";
}

function kindOf(found, language) {
  const kind = KINDS.find((name) => found.groups[name] !== undefined);
  return kind === "word" || kind === "call" ? word(found[0], kind === "call", language) : kind;
}

// Adds a piece; plain text that follows plain text joins it.
function add(pieces, kind, text) {
  if (!text) return;
  if (!kind && pieces.length && !pieces.at(-1).kind) pieces.at(-1).text += text;
  else pieces.push({ kind, text });
}

// text: the code · name: what stands behind the fence. Returns [{ kind, text }]; joined, the texts are the code again.
export function pieces(text, name) {
  const language = LANGUAGES[ALSO[name.toLowerCase()] || name.toLowerCase()];
  if (!language) return [{ kind: "", text }];
  const all = [];
  let at = 0;
  for (const found of text.matchAll(reader(language))) {
    add(all, "", text.slice(at, found.index));
    add(all, kindOf(found, language), found[0]);
    at = found.index + found[0].length;
  }
  add(all, "", text.slice(at));
  return all;
}
