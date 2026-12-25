// The id of a new chat, also where the browser has no crypto.randomUUID: over plain HTTP in the own network.
// Run: node --test tests/js/
import assert from "node:assert/strict";
import { test } from "node:test";
import { newId } from "../../host/agents/web/ids.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const plain = { getRandomValues: (bytes) => crypto.getRandomValues(bytes) };  // what a page over HTTP has

test("a chat gets a random UUID with and without crypto.randomUUID", () => {
  for (const source of [undefined, plain]) {
    const ids = Array.from({ length: 200 }, () => newId(source));
    for (const id of ids) assert.match(id, UUID);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test("every byte stands in its place, small ones with their zero", () => {
  const counted = { getRandomValues: (bytes) => bytes.map((_, at) => at) };
  assert.equal(newId(counted), "00010203-0405-4607-8809-0a0b0c0d0e0f");
});
