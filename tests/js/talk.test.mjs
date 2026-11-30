// The conversation of a call: who speaks when, and what the agent is told. Run: node --test tests/js/
import assert from "node:assert/strict";
import { test } from "node:test";
import { plain } from "../../web/static/js/speak.js";
import { Talk } from "../../web/static/js/talk.js";

const CALL = { id: 7, reason: "Offer expires", text: "Brandt has **not** answered." };

// A workspace whose agent answers each message, a voice that remembers what it said, an ear that hears the given words once each.
function talk(heard, answers = ["Done."]) {
  const log = { said: [], sent: [], refused: [], ended: [] };
  const api = { transcribe: async (words) => ({ text: words }), end: async (chat) => log.ended.push(chat), answer: async (chat, id, allow) => log.refused.push([id, allow]),
    async* stream(body) { log.sent.push(body); yield { kind: "ask", id: "q1", text: "rm" }; yield { kind: "tool", text: "ask crm" }; yield { kind: "text", text: answers.shift() || "…" }; } };
  const voice = { say: async (text) => { log.said.push(text); }, stop() {} };
  const ear = heard && { hear: async () => heard.shift() ?? null, stop() {}, cancel() {} };
  return [new Talk({ api, voice, ear, call: CALL, changed() {} }), log];
}

test("what is read aloud carries no signs of Markdown", () => {
  assert.equal(plain("## Offer\n\n- **Brandt** has `not` answered.\n- See [the deal](https://x.test) and [[Brandt]]."), "Offer. Brandt has not answered. See the deal and Brandt.");
});

test("the agent says what it called for, the user answers, the agent answers that", async () => {
  const [call, log] = talk(["Extend it.", "Thanks."], ["I extend it by a week.", "Goodbye."]);
  await call.start();
  assert.deepEqual(log.said, [CALL.text, "I extend it by a week.", "Goodbye."]);
  assert.deepEqual(call.lines.map((line) => line.who), ["agent", "user", "agent", "user", "agent"]);
  assert.equal(call.mode, "idle");  // nobody spoke any more
});

test("the agent learns with the first words that it is on the phone, and may run nothing unseen", async () => {
  const [call, log] = talk(["Extend it.", "Thanks."]);
  await call.start();
  assert.match(log.sent[0].message, /on the phone about: Offer expires[\s\S]*Brandt has \*\*not\*\* answered\.[\s\S]*Extend it\.$/);
  assert.match(log.sent[1].message, /^\[Still on the phone/);
  assert.deepEqual([log.sent[0].chat, log.sent[0].agent, log.refused[0]], ["call-7", "auto", ["q1", false]]);
});

test("where the user cannot be heard the agent only speaks", async () => {
  const [call, log] = talk(null);
  await call.start();
  assert.deepEqual([log.said, log.sent, call.mode], [[CALL.text], [], "idle"]);
});

test("hanging up ends the conversation with the agent, if there was one", async () => {
  const [silent, quiet] = talk([]);
  await silent.start();
  silent.end();
  const [call, log] = talk(["Extend it."]);
  await call.start();
  call.end();
  assert.deepEqual([quiet.ended, log.ended], [[], ["call-7"]]);
});
