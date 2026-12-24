// Which language the pages of a host speak, and their words in it: German, English or Turkish. A person chooses
// one for this browser (choose); nothing chosen, it is the browser's own, and English where that is none of ours.
// The words are written in English in the code. Every part of a page (the workspace, the chat, an app) keeps its
// other languages as files of its own, one per language, and takes them in with words(): what it gets back turns
// an English text into the reader's. Looked up by Lit's own @lit/localize (vendor/lit-localize.js) in its runtime
// mode, with the English text as the id of a message, so a file of a language reads as a list of pairs and needs
// no build. A text a file does not have stays English.
//
// The language is fixed while a page is open: choose() loads the page again, since dates, numbers and what the
// server answered were written in the old one.
import { configureLocalization, msg } from "./vendor/lit-localize.js";

export const LANGUAGES = [["de", "Deutsch"], ["en", "English"], ["tr", "Türkçe"]];  // each named in its own words
const SOURCE = "en";         // the language the code is written in
const KEY = "efex.language";  // where the browser keeps what was chosen

// The one of ours a wish names ("de-AT" is "de"), or "".
export function known(wish) {
  const code = String(wish || "").toLowerCase().split(/[-_]/)[0];
  return LANGUAGES.some(([ours]) => ours === code) ? code : "";
}

function kept() {
  try {
    return known(globalThis.localStorage?.getItem(KEY));
  } catch {
    return "";  // a browser that keeps nothing for this page
  }
}

// The region the browser names ("AT" of "de-AT"), or "".
function region(tag) {
  try {
    return new Intl.Locale(tag).region || "";
  } catch {
    return "";
  }
}

const browser = globalThis.navigator?.language || SOURCE;
export const chosen = kept();                                // "": as the browser has it
export const language = chosen || known(browser) || SOURCE;  // the words: "de", "en" or "tr"
// Dates and numbers: in the language of the words, written as where the reader lives. English chosen in Germany is
// "en-DE": the day before the month, the week from Monday.
export const locale = [language, region(browser)].filter(Boolean).join("-");
if (globalThis.document) document.documentElement.lang = language;  // what reads the page aloud or breaks its words knows it

// Another language for this browser, "" for the browser's own. The page starts again in it.
export function choose(code) {
  if (known(code)) localStorage.setItem(KEY, known(code));
  else localStorage.removeItem(KEY);
  location.reload();
}

const shelf = {};  // every part's words in the reader's language, by "part/English text"
const { setLocale } = configureLocalization({ sourceLocale: SOURCE, targetLocales: LANGUAGES.map(([code]) => code).filter((code) => code !== SOURCE),
  loadLocale: async () => ({ templates: shelf }) });
if (language !== SOURCE && globalThis.window) await setLocale(language);

// The words of one part. load: (code) => the module of that language, which exports `templates`, English text ->
// the text in that language. Gives t: (English text) => the text in the reader's language.
export async function words(part, load) {
  if (language !== SOURCE) {
    const { templates = {} } = await load(language).catch(() => ({}));
    for (const [text, said] of Object.entries(templates)) shelf[`${part}/${text}`] = said;
  }
  return (text) => msg(text, { id: `${part}/${text}` });
}
