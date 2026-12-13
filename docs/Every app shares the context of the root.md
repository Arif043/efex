# Every app shares the context of the root

> The notes and files lie once, in `context/` of the root, and every app's folder holds a link to it.

Part of: [[The context]]

Each app of a root works only in its own subfolder and knows nothing of the others. The one thing they share is
the context of the root.

- **Where it lies.** `context/` in the root, with two folders. `context/notes/`: one Markdown file per note,
  `<title>.md`, in the root of that folder or in folders below it. `context/files/`: documents as they came, in
  folders; see [[Files of the context are kept as they came, without versions]].
- **How an app reaches it.** Every app's working directory holds a link named `context` to that folder, so its
  agent finds `./context/notes` and `./context/files`. The command `link` writes these links again, together
  with aios's blocks of `AGENTS.md`.
- **How agents learn of it.** `AGENTS.md` of the root carries a marked block about the context, under the heading
  "Context", written by aios. Every agent working in the root reads that file, the apps' agents too. An app's
  agent only reads the context; what it learns for it, it reports under "For the context:".
- **Who writes it.** People and aios: a person through the dashboard or with an editor in `context/`, an agent
  through the `aios.py note-…` commands for notes (`note-add`, `note-write`, `note-rename`, `note-move`,
  `note-remove`, `folder-add` and the others) and the `file-…` commands for files. The note commands keep titles
  unique and let links follow a renamed note.
- **Folders are places, not meanings.** A link finds its note in any folder; what belongs together is said by
  links, not by where a file lies.

Because a note is plain Markdown, an existing vault can be copied into `context/notes/` or that folder can be
opened as a vault in Obsidian.

A root made by an older aios kept its notes in `wissensbasis/`, with a link of that name in every app's folder.
The first command run on such a root moves the folder, with its past, to `context/notes/`, makes `context/files/`,
removes the old links and writes the new ones and `AGENTS.md` again. Notes on both sides are never mixed: `check`
names it.

An app's own texts may name notes in double square brackets, and aios gives it a way to read those notes as they are now:
see [[An app resolves the links to notes in its own texts]].

## See also

- [[One idea makes one note]] — the rules each note follows
- [[Every change of a note is kept as a Git version]] — the past of the notes
- [[Every app works only in its own folder]] — why the context is the only thing apps share
- [[aios writes the marked blocks of AGENTS.md, the user writes the business]] — where the block about the context stands

Source: README.md (root table, "Commands", "Notes in an app"); lib/shared.py; lib/agents_file.py (`KNOWLEDGE`); references/zettelkasten.md (opening, "What the user asks", "Folders"); PRODUCT.md, "Product Purpose"
