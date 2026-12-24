// The chat's calls to its server: the addresses hostkit gives every app under api/chat.
import { language } from "./language.js";
import { browser } from "./server.js";

export class ChatApi {
  // base: where the app is served, e.g. "/" or "/apps/crm/". Who calls, the browser says with its session.
  // server: the one the page was handed (server.js).
  constructor(base, server = browser) {
    Object.assign(this, { base, server });
  }

  async send(path, body, headers = {}) {
    const json = body && !(body instanceof Blob);
    return this.server.fetch(`${this.base}api/${path}`, { method: body ? "POST" : "GET", body: json ? JSON.stringify(body) : body,
      headers: { "Content-Type": json ? "application/json" : "application/octet-stream", ...headers } });
  }

  async call(path, body, headers) {
    const response = await this.send(path, body, headers);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || response.statusText);
    return data;
  }

  info() { return this.call("chat/info"); }
  stop(chat) { return this.call("chat/stop", { chat }); }
  end(chat) { return this.call("chat/end", { chat }); }
  // The chats the server keeps for this account. find: only those with these words in their name or in what was said.
  chats(find = "") { return this.call(`chat/list${find ? `?find=${encodeURIComponent(find)}` : ""}`); }
  turns(chat) { return this.call(`chat/turns?chat=${encodeURIComponent(chat)}`); }
  remove(chat) { return this.call("chat/remove", { chat }); }
  answer(chat, id, allow, answers) { return this.call("chat/answer", { chat, id, allow, answers }); }
  attach(chat, file) { return this.call("chat/attach", file, { "X-Chat": chat, "X-Name": encodeURIComponent(file.name) }); }
  transcribe(blob) { return this.call("chat/memo", blob, { "X-Language": language }); }

  // An attached file again, for its preview. A kind the server does not show comes back empty.
  async file(chat, name) {
    const response = await this.send("chat/file", { chat, name });
    if (response.status === 415) return new Blob([]);
    if (!response.ok) throw new Error(response.statusText);
    return new Blob([await response.arrayBuffer()], { type: (response.headers.get("Content-Type") || "").split(";")[0] });
  }

  // The answer that is still coming in a chat the server keeps, from its beginning. None coming: nothing.
  join(chat) { return this.stream({ chat }, "chat/join"); }

  // The agent's answer as it arrives: one event after the other.
  async* stream(body, path = "chat") {
    const response = await this.send(path, body);
    if (!response.ok) throw new Error((await response.json()).error || response.statusText);
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      const blocks = (rest + value).split("\n\n");
      rest = blocks.pop();
      for (const block of blocks) if (block.startsWith("data: ")) yield JSON.parse(block.slice(6));
    }
  }
}
