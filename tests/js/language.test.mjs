// The languages the pages speak (host/agents/web/language.js) and the words of every part in them: each part has
// a file per language beside its code, and no text the code says is missing from one.
// Run: node --test tests/js/
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const HOME = new URL("../../", import.meta.url);
// Every part with words of its own: the folder of its code, with locales/ in it.
const PARTS = ["web/static/js/", "web/static/js/notes/", "host/agents/web/", "host/web/ui/"];
const OTHERS = ["de", "tr"];  // English is what the code says

const said = async (part, code) => (await import(new URL(`${part}locales/${code}.js`, HOME))).templates;
const marks = (text) => (text.match(/\{\w+\}/g) || []).sort();
// The texts the code of a part hands to t() as they are written there.
function written(part) {
  const files = readdirSync(new URL(part, HOME)).filter((name) => name.endsWith(".js"));
  return new Set(files.flatMap((name) => [...readFileSync(new URL(part + name, HOME), "utf8").matchAll(/\bt\("((?:[^"\\]|\\.)*)"\)/g)].map((found) => JSON.parse(`"${found[1]}"`))));
}

for (const part of PARTS) {
  test(`${part}: every language has the same texts, with the same places for what is filled in`, async () => {
    const [german, turkish] = await Promise.all(OTHERS.map((code) => said(part, code)));
    assert.deepEqual(Object.keys(turkish).sort(), Object.keys(german).sort());
    for (const words of [german, turkish]) {
      for (const [text, other] of Object.entries(words)) {
        assert.ok(other.trim(), `nothing for ${text}`);
        assert.deepEqual(marks(other), marks(text), text);
      }
    }
  });

  test(`${part}: no text of the code is missing from a language`, async () => {
    for (const code of OTHERS) {
      const words = await said(part, code);
      assert.deepEqual([...written(part)].filter((text) => !(text in words)), [], code);
    }
  });
}

// A page of the browser, as far as the languages need one: what it speaks and where it tells of a change. Each is
// a process of its own, since a page has one language for as long as it is open. body: what the page does with the
// module `it`; what it returns comes back.
function page(spoken, body) {
  const script = `globalThis.window = new EventTarget();
    Object.defineProperty(globalThis, "navigator", { value: { language: ${JSON.stringify(spoken)} }, configurable: true });
    const HOME = ${JSON.stringify(HOME.href)};
    const it = await import(new URL("host/agents/web/language.js", HOME));
    console.log(JSON.stringify(await (${body})()));`;
  const ran = spawnSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8" });
  assert.equal(ran.status, 0, ran.stderr);
  return JSON.parse(ran.stdout);
}

test("a wish names one of the three languages or none", () => {
  const found = page("en-GB", `() => [it.LANGUAGES.map(([code]) => code), ["de-AT", "TR", "en_US", "fr", "", null].map(it.known)]`);
  assert.deepEqual(found, [["de", "en", "tr"], ["de", "tr", "en", "", "", ""]]);
});

test("the page speaks the browser's language where it is one of ours, and writes dates as where the reader lives", () => {
  const found = page("tr-TR", `async () => {
    const t = await it.words("test", (code) => import(new URL("host/web/ui/locales/" + code + ".js", HOME)));
    return [it.language, it.locale, it.chosen, t("Today"), t("A text no file has")];
  }`);
  assert.deepEqual(found, ["tr", "tr-TR", "", "Bugün", "A text no file has"]);
});

test("a part whose file of a language is missing stays English, and two parts keep their own words for one text", () => {
  const found = page("de", `async () => {
    const none = await it.words("none", () => Promise.reject(new Error("no such file")));
    const one = await it.words("one", async () => ({ templates: { Open: "Öffnen" } }));
    const other = await it.words("other", async () => ({ templates: { Open: "Offen" } }));
    return [it.locale, none("Open"), one("Open"), other("Open")];
  }`);
  assert.deepEqual(found, ["de", "Open", "Öffnen", "Offen"]);
});

test("a browser in a language that is none of ours reads English, written as in its own country", () => {
  const found = page("fr-CH", `async () => {
    const t = await it.words("test", () => { throw new Error("English needs no file"); });
    return [it.language, it.locale, t("Today")];
  }`);
  assert.deepEqual(found, ["en", "en-CH", "Today"]);
});
