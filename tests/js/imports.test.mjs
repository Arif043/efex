// Every file a page takes in is there: one wrong path and the page stays empty, and no other test opens a page.
// Run: node --test tests/js/
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const HOME = fileURLToPath(new URL("../../", import.meta.url));
// Where the host serves what lies in which folder (host/static.py): the address of a folder, and its files.
const SERVED = [["/kit/", "host/agents/web/"], ["/ui/", "host/web/ui/"], ["/", "web/static/"]];
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)"(\.{1,2}\/[^"]+)"/g;

const scripts = (folder) => readdirSync(folder, { recursive: true }).map(String).filter((name) => name.endsWith(".js") && !name.includes("vendor"));
const fileOf = (address) => {
  const [at, folder] = SERVED.find(([start]) => address.startsWith(start));
  return `${HOME}${folder}${address.slice(at.length)}`;
};

test("every import leads to a file the host serves", () => {
  let seen = 0;
  const gone = SERVED.flatMap(([at, folder]) => scripts(`${HOME}${folder}`).flatMap((name) =>
    [...readFileSync(`${HOME}${folder}${name}`, "utf8").matchAll(IMPORT)].map(([, path]) => {
      seen += 1;
      return existsSync(fileOf(new URL(path, `http://host${at}${name}`).pathname)) ? "" : `${folder}${name}: ${path}`;
    }))).filter(Boolean);
  assert.deepEqual(gone, []);
  assert.ok(seen > 200, `only ${seen} imports were found`);
});
