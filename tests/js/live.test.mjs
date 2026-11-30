// A call with a voice that hears and speaks at once: what goes over the line, and what the call makes of it.
// Run: node --test tests/js/
import assert from "node:assert/strict";
import { test } from "node:test";
import { GeminiLine } from "../../web/static/js/lines.js";
import { LiveTalk } from "../../web/static/js/live-talk.js";
import { packed, unpacked } from "../../web/static/js/pcm.js";

const CALL = { id: 7, reason: "Offer expires", text: "Brandt has not answered." };
const settled = () => new Promise((done) => setTimeout(done, 0));

// A socket that remembers what was sent and lets the test play the provider.
class Socket {
  constructor(url) { Object.assign(this, { url, sent: [], readyState: 1 }); Socket.last = this; }
  send(text) { this.sent.push(JSON.parse(text)); }
  says(message) { return this.onmessage({ data: JSON.stringify(message) }); }
  close() { this.readyState = 3; }
}

// A call with a line, a microphone and a speaker that only remember.
function call(answer = "It is extended.") {
  const log = { told: [], done: [], played: [], ended: [], asked: [] };
  const line = { open: async () => {}, tell: (words) => log.told.push(words), done: (task, result) => log.done.push([task.id, result]), sound() {}, close() { log.closed = true; } };
  const mic = { muted: false, open: async () => {}, close() {} };
  const speaker = { speaks: false, play: (sound) => log.played.push(sound), hush() { log.hushed = true; }, close() {} };
  const api = { end: async (chat) => log.ended.push(chat), answer: async () => {}, async* stream(body) { log.asked.push(body); yield { kind: "text", text: answer }; } };
  return [new LiveTalk({ api, opened: async () => ({}), line, mic, speaker, call: CALL, changed() {} }), log, mic, speaker];
}

test("sound survives the way to the provider and back", () => {
  const back = unpacked(packed(Float32Array.from([0, 0.5, -0.5, 1, -1, 2])));
  assert.deepEqual([...back].map((sample) => Math.round(sample * 100) / 100), [0, 0.5, -0.5, 1, -1, 1]);
});

test("a line to Gemini sets the session up and is ready when Gemini says so", async () => {
  const line = new GeminiLine(Socket);
  const ready = line.open({ url: "wss://x.test?access_token=once", setup: { model: "models/m" } }, {});
  Socket.last.onopen();
  await Socket.last.says({ setupComplete: {} });
  await ready;
  line.sound("AAA=");
  line.tell("Hello");
  line.done({ id: "t1", name: "hand_over" }, "Started.");
  assert.deepEqual(Socket.last.sent, [{ setup: { model: "models/m" } }, { realtimeInput: { audio: { data: "AAA=", mimeType: "audio/pcm;rate=16000" } } },
    { clientContent: { turns: [{ role: "user", parts: [{ text: "Hello" }] }], turnComplete: true } },
    { toolResponse: { functionResponses: [{ id: "t1", name: "hand_over", response: { result: "Started." } }] } }]);
});

test("a line to Gemini tells the call what it hears in the call's own words", async () => {
  const heard = [];
  const line = new GeminiLine(Socket);
  line.open({ url: "wss://x.test", setup: {} }, { sound: (data) => heard.push(["sound", data]), said: (who, words) => heard.push([who, words]),
    cutIn: () => heard.push(["cut in"]), task: (task) => heard.push(["task", task]), closed() {} }).catch(() => {});
  await Socket.last.says({ serverContent: { modelTurn: { parts: [{ inlineData: { data: "QUJD" } }] }, outputTranscription: { text: "Hello" } } });
  await Socket.last.says({ serverContent: { inputTranscription: { text: "Wait" }, interrupted: true } });
  await Socket.last.says({ toolCall: { functionCalls: [{ id: "t1", name: "hand_over", args: { task: "Extend it." } }] } });
  assert.deepEqual(heard, [["sound", "QUJD"], ["agent", "Hello"], ["user", "Wait"], ["cut in"], ["task", { id: "t1", name: "hand_over", words: "Extend it." }]]);
});

test("a provider that refuses the session fails the opening, so the call can go on another way", async () => {
  const line = new GeminiLine(Socket);
  const ready = line.open({ url: "wss://x.test", setup: {} }, { closed() {} });
  Socket.last.onclose({ reason: "API key not valid" });
  await assert.rejects(ready, /API key not valid/);
});

test("the live call opens, asks the voice to begin, and writes down who said what", async () => {
  const [talk, log, mic, speaker] = call();
  assert.equal(talk.mode, "connecting");
  await talk.start();
  assert.deepEqual([talk.mode, log.told.length], ["open", 1]);
  talk.said("agent", " Hello,");
  talk.said("agent", " Brandt has not answered.");
  talk.said("user", "Extend it.");
  assert.deepEqual(talk.lines, [{ who: "agent", text: "Hello, Brandt has not answered." }, { who: "user", text: "Extend it." }]);
  speaker.speaks = true;
  assert.equal(talk.mode, "answering");
  talk.press();
  assert.deepEqual([mic.muted, talk.mode], [true, "muted"]);
  talk.cutIn();
  assert.equal(log.hushed, true);
});

test("a task the voice hands over goes to the workspace's agent, and its result back to the voice", async () => {
  const [talk, log] = call("It is extended to the 7th.");
  await talk.start();
  const working = talk.task({ id: "t1", name: "hand_over", words: "Extend the offer for Brandt by a week." });
  assert.deepEqual([log.done[0][0], talk.mode], ["t1", "handing"]);  // the voice hears at once that the work began
  await working;
  assert.match(log.asked[0].message, /Extend the offer for Brandt by a week\.$/);
  assert.deepEqual([log.asked[0].chat, log.told.at(-1), talk.mode], ["call-7", "[Result of the task you handed over: It is extended to the 7th.]", "open"]);
});

test("a line that goes away is shown, and hanging up closes everything", async () => {
  const [talk, log] = call();
  await talk.start();
  talk.closed();
  assert.equal(talk.mode, "closed");
  talk.end();
  await settled();
  assert.deepEqual([log.closed, log.ended], [true, ["call-7"]]);
});
