// The texts of notes that other notes show inside themselves. A text is fetched when it is first asked
// for; until it is there the answer is null, and `changed` is called when it has come.
export class Embeds {
  constructor(api, changed) {
    Object.assign(this, { api, changed, texts: new Map() });
  }

  text(id) {
    if (!this.texts.has(id)) this.fetch(id);
    return this.texts.get(id);
  }

  async fetch(id) {
    this.texts.set(id, null);
    const note = await this.api.get(`notes/${id}`).catch(() => ({ content: "" }));
    this.texts.set(id, note.content);
    this.changed();
  }

  // After a note changed, nothing that was fetched is sure any more.
  clear() {
    this.texts.clear();
  }
}
