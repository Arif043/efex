import assert from "node:assert/strict";
import { test } from "node:test";

import { Dictation } from "../../host/agents/web/dictation.js";

const piece = (level) => new Float32Array(1600).fill(level);
const [VOICE, ROOM] = [0.2, 0.001];

// A dictation whose hearing answers with how many tenths of a second it was given, when the test lets it.
function dictation() {
  const log = { asked: [], shown: [], broke: [] };
  const open = [];
  const made = new Dictation({ hear: (samples) => new Promise((done, failed) => { log.asked.push(samples.length / 1600); open.push({ done, failed }); }),
    shown: (text) => log.shown.push(text), broke: (error) => log.broke.push(error.message) });
  const say = (level, count) => { for (let i = 0; i < count; i++) made.heard(piece(level)); };
  const answer = async (text) => { open.shift().done(text); await new Promise((later) => setTimeout(later)); };
  return { made, log, say, answer, open };
}

test("silence and a single noise are never asked", async () => {
  const { made, log, say } = dictation();
  say(ROOM, 50);
  say(VOICE, 1);
  say(ROOM, 50);
  assert.equal(await made.end(), "");
  assert.deepEqual(log.asked, []);
});

test("the passage being spoken is asked again every second, and its words are set right", async () => {
  const { log, say, answer } = dictation();
  say(ROOM, 20);
  say(VOICE, 10);
  assert.deepEqual(log.asked, [10]);  // three pieces of the room before the first word, then seven of the voice
  say(VOICE, 25);
  assert.deepEqual(log.asked, [10]);  // one at a time
  await answer("Guten");
  assert.deepEqual([log.asked, log.shown], [[10, 35], ["Guten"]]);
  await answer("Guten Morgen");
  assert.deepEqual(log.shown, ["Guten", "Guten Morgen"]);
});

test("a pause ends the passage: it is asked once more as a whole and stays", async () => {
  const { made, log, say, answer } = dictation();
  say(VOICE, 12);
  await answer("Guten Morgän");
  say(ROOM, 7);
  assert.deepEqual(log.asked, [10, 19]);
  say(VOICE, 12);
  await answer("Guten Morgen.");
  assert.deepEqual(log.asked, [10, 19, 12]);
  await answer("Wie geht");
  assert.deepEqual(log.shown, ["Guten Morgän", "Guten Morgen.", "Guten Morgen. Wie geht"]);
  const over = made.end();
  await answer("Wie geht es?");
  assert.equal(await over, "Guten Morgen. Wie geht es?");
});

test("a late answer about a passage that is over does not stand before its words", async () => {
  const { log, say, answer } = dictation();
  say(VOICE, 10);
  say(ROOM, 7);         // over while the first answer is still coming
  say(VOICE, 10);
  await answer("Eins");
  await answer("Eins.");
  await answer("Zwei");
  assert.deepEqual(log.shown, ["Eins", "Eins.", "Eins. Zwei"]);
});

test("someone who does not pause is cut at half a minute", async () => {
  const { log, say, answer } = dictation();
  say(VOICE, 300);
  await answer("a");
  assert.deepEqual(log.asked, [10, 290]);
});

test("when hearing fails nothing more is asked and the end says why", async () => {
  const { made, log, say, open } = dictation();
  say(VOICE, 10);
  open.shift().failed(new Error("No speech recognition"));
  await new Promise((later) => setTimeout(later));
  say(VOICE, 30);
  assert.deepEqual([log.asked, log.broke], [[10], ["No speech recognition"]]);
  await assert.rejects(made.end(), /No speech recognition/);
});
