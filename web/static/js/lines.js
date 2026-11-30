// A line to a provider whose model hears and speaks at once. Every provider speaks its own protocol; a line
// turns it into the same few things for a call (live-talk.js):
//
//   await line.open(session, heard)   session: what the workspace's server got from the provider (voices.py)
//   line.sound(packed)                what the microphone hears, a tenth of a second at a time
//   line.tell(words)                  something the model is to know or to say, as text
//   line.done(task, result)           the answer to a task the model handed over
//   line.close()
//
//   heard.sound(packed)               the model's voice
//   heard.said(who, words)            a piece of what "user" or "agent" said, written down
//   heard.cutIn()                     the user spoke into the model's words
//   heard.task({ id, name, words })   the model hands over a task
//   heard.closed()                    the line is gone
//
// Another provider is another class here, under its name in LINES.

export class GeminiLine {
  // Socket: who opens the connection, the browser's WebSocket unless a test says otherwise.
  constructor(Socket = globalThis.WebSocket) {
    Object.assign(this, { Socket, socket: null, heard: null });
  }

  // Resolves when the model is ready to hear; fails if the provider refuses the session.
  open(session, heard) {
    this.heard = heard;
    this.socket = new this.Socket(session.url);
    return new Promise((ready, refused) => {
      this.socket.onopen = () => this.send({ setup: session.setup });
      this.socket.onclose = (event) => { refused(new Error(event.reason || "The line was closed")); heard.closed(); };
      this.socket.onmessage = async (event) => {
        const message = JSON.parse(typeof event.data === "string" ? event.data : await event.data.text());
        if (message.setupComplete) ready();
        else this.read(message);
      };
    });
  }

  read(message) {
    const { serverContent: content = {}, toolCall } = message;
    for (const part of content.modelTurn?.parts || []) if (part.inlineData) this.heard.sound(part.inlineData.data);
    if (content.inputTranscription?.text) this.heard.said("user", content.inputTranscription.text);
    if (content.outputTranscription?.text) this.heard.said("agent", content.outputTranscription.text);
    if (content.interrupted) this.heard.cutIn();
    for (const call of toolCall?.functionCalls || []) this.heard.task({ id: call.id, name: call.name, words: call.args?.task || "" });
  }

  send(message) {
    if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(message));
  }

  sound(packed) {
    this.send({ realtimeInput: { audio: { data: packed, mimeType: "audio/pcm;rate=16000" } } });
  }

  tell(words) {
    this.send({ clientContent: { turns: [{ role: "user", parts: [{ text: words }] }], turnComplete: true } });
  }

  done(task, result) {
    this.send({ toolResponse: { functionResponses: [{ id: task.id, name: task.name, response: { result } }] } });
  }

  close() {
    if (this.socket) this.socket.onclose = null;
    this.socket?.close();
  }
}

export const LINES = { gemini: GeminiLine };
