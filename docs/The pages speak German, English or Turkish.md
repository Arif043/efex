# The pages speak German, English or Turkish

> A person chooses the language for their browser, or it is the browser's own; the words are written in English in the code and each part keeps its other languages as files of its own.

Part of: [[The dashboard]]

**Which language.** Settings, Display, "Language" offers "As the browser", Deutsch, English and Türkçe, each
named in its own words. The choice is kept in the browser (`efex.language`), like the wallpaper: every device and
every person has their own. Nothing chosen, it is the browser's language, and English where that is none of the
three. The page starts again when another one is chosen, since dates, numbers and what the server answered were
written in the old one.

**One place says it.** `kit/language.js` (`host/agents/web/language.js`) gives every page of a host
`language` ("de", "en" or "tr") and `locale`: the language with the region of the browser, for dates and numbers.
English chosen in Germany is `en-DE`, so the day stands before the month and the week starts on Monday. The
workspace, the context app, the chat, the widgets of the design system, Spotlight, dictation and the voice of a
call all take it from there.

**The words.** The code says its texts in English: `t("Sign out")`. Each part has a folder `locales/` with one
file per other language, `de.js` and `tr.js`, that reads as a list of pairs:

```js
export const templates = {
  "Sign out": "Abmelden", "Step {n} of {all}": "Schritt {n} von {all}",
};
```

A part takes its files in with `words()` and gets its `t` back:

```js
import { words } from "../kit/language.js";
export const t = await words("shop", (code) => import(`./locales/${code}.js`));
```

The name of the part keeps its words apart from those of the others: "Open" is "Öffnen" on a button and "Offen"
on a task. A text a file does not have stays English, and so does a part without a file for the language. The
parts of efex are the workspace (`web/static/js/`), the context app (`web/static/js/notes/`), the chat
(`host/agents/web/`) and the design system (`host/web/ui/`). An app of a skill does the same with its own words.

**Lit looks them up.** The lookup is Lit's own `@lit/localize` in its runtime mode
(`host/agents/web/vendor/lit-localize.js`, one file, BSD-3-Clause). The English text is the id of a message, so a
file of a language is written by hand and nothing is built: its tools that draw the texts out of the code and
make the files need npm, which efex does not have.

**Where a page stands alone.** The sign-in page (`host/web/login.js`) brings its own words in the three
languages and reads the same choice of the browser. The service worker cannot ask the browser what was chosen,
so the page says it in the worker's address (`sw.js?language=tr`): a push of a call is named in that language.
The server speaks for Spotlight only: `GET /spotlight?language=` names the workspace's pages in the language
asked. A title an app gives per language in its `app.json`, and the catalog of the Skill Store, may name `tr`
beside `en` and `de`; a language that is missing is read in English.

**A test finds what is missing.** `tests/js/language.test.mjs` reads every text the code hands to `t()` and
fails when a language of that part does not have it, when the two languages of a part differ in their texts, or
when a `{place}` to fill in is lost in one.

## See also

- [[Every app builds from the widgets of the design system]] — the widgets that say "Close" and "Today" themselves
- [[A day is chosen from a month]] — dates as the reader's language and region write them
- [[Spotlight finds what the workspace holds on every page]] — the one place where the server is asked in a language
- [[app.json is the contract between a skill and a host]] — a title as a text, or one per language

Source: host/agents/web/language.js; web/static/js/display.js; host/web/login.js; web/static/sw.js; lib/spotlight.py; tests/js/language.test.mjs
