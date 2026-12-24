// The notes of the demo's context, kept in memory: what the views of the host show of them (notes, note, graph,
// search) is worked out here again after every change, so a note that is written, added, renamed, moved or removed
// shows as it would in a workspace. Nothing is kept: the page that is opened again shows the café as it was.
const LINK = /\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]/g;

const now = () => new Date().toISOString().slice(0, 19);
const excerpt = (content) => content.split("\n").find((line) => line.startsWith(">")) || content.split("\n").find((line) => line.trim() && !line.startsWith("#")) || "";

export class DemoNotes {
  // recorded: the note views as the host answered them, by their address below api/.
  constructor(recorded) {
    this.root = recorded.notes.root;
    this.folders = new Set(recorded.notes.folders);
    this.notes = new Map(recorded.notes.notes.map((entry) => {
      const { id, title, content, updated, folder } = recorded[`notes/${entry.id}`];
      return [id, { id, title, content, updated, folder }];
    }));
    this.next = 0;
  }

  byTitle(title) {
    const wanted = title.trim().toLowerCase();
    return [...this.notes.values()].find((note) => note.title.toLowerCase() === wanted);
  }

  linked(note) {
    const titles = [...new Set([...note.content.matchAll(LINK)].map((found) => found[1].trim()))];
    const links = titles.map((title) => this.byTitle(title)).filter(Boolean).map(({ id, title }) => ({ id, title }));
    return { links, missing: titles.filter((title) => !this.byTitle(title)) };
  }

  backlinks(note) {
    return [...this.notes.values()].filter((other) => other !== note && this.linked(other).links.some((link) => link.id === note.id))
      .map(({ id, title }) => ({ id, title }));
  }

  // The views, in the form the host gives them.
  listed() {
    const notes = [...this.notes.values()].sort((a, b) => a.title.localeCompare(b.title, "de")).map((note) => ({
      id: note.id, title: note.title, links: this.linked(note).links.filter((target) => target.id !== note.id).length, backlinks: this.backlinks(note).length,
      lines: note.content.split("\n").length, updated: note.updated, folder: note.folder }));
    const issues = [];
    for (const { id, title, lines, links, backlinks } of notes) {
      for (const target of this.linked(this.notes.get(id)).missing) issues.push({ kind: "missing", id, title, target });
      if (notes.length > 1 && !links && !backlinks) issues.push({ kind: "alone", id, title });
      if (lines > 200) issues.push({ kind: "long", id, title, lines, limit: 200 });
    }
    return { initialized: true, root: this.root, folders: [...this.folders].sort(), notes, issues };
  }

  shown(id) {
    const note = this.notes.get(id);
    return note ? { ...note, ...this.linked(note), backlinks: this.backlinks(note) } : null;
  }

  graph() {
    const lines = [];
    for (const note of this.notes.values()) for (const link of this.linked(note).links) lines.push([note.id, link.id]);
    const weight = (id) => lines.filter((line) => line.includes(id)).length;
    return { nodes: [...this.notes.values()].map(({ id, title }) => ({ id, title, weight: weight(id), missing: false })), lines };
  }

  found(text) {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    const notes = [...this.notes.values()].filter((note) => words.every((word) => `${note.title}\n${note.content}`.toLowerCase().includes(word)));
    return { notes: notes.map(({ id, title, content }) => ({ id, title, excerpt: excerpt(content) })) };
  }

  // The commands of the context, as the dashboard sends them. Each returns what the command prints
  // (lib/note_commands.py): a page reads the id of a note from it.
  write(id, text) {
    const note = this.known(id);
    Object.assign(note, { content: text, updated: now() });
    return `Note ${id} written: ${note.title}`;
  }

  add(title, folder = "", text = "") {
    if (!title.trim()) throw new Error("A note needs a title");
    if (this.byTitle(title)) throw new Error(`A note '${title.trim()}' is there already`);
    const id = `demo${String(++this.next).padStart(6, "0")}`;
    this.notes.set(id, { id, title: title.trim(), content: text || `# ${title.trim()}\n`, updated: now(), folder });
    if (folder) this.folders.add(folder);
    return `Note ${id} added: ${title.trim()}`;
  }

  rename(id, title) {
    const note = this.known(id);
    const before = note.title;
    note.title = title.trim();
    for (const other of this.notes.values()) other.content = other.content.replaceAll(`[[${before}]]`, `[[${note.title}]]`).replaceAll(`[[${before}|`, `[[${note.title}|`);
    return `Note ${id} is now called: ${note.title}. Links to it follow.`;
  }

  move(id, folder) {
    const note = this.known(id);
    note.folder = folder || "";
    if (note.folder) this.folders.add(note.folder);
    return `Note ${id} lies in ${note.folder || "the top"} now: ${note.title}`;
  }

  remove(id) {
    const note = this.known(id);
    this.notes.delete(id);
    return `Note removed: ${note.title}`;
  }

  known(id) {
    const note = this.notes.get(id);
    if (!note) throw new Error(`No note ${id}`);
    return note;
  }
}
