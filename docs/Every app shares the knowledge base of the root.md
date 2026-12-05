# Every app shares the knowledge base of the root

> The notes lie once, in `wissensbasis/` of the root, and every app's folder holds a link to them.

Part of: [[The knowledge base]]

Each app of a root works only in its own subfolder and knows nothing of the others. The one thing they share is
the knowledge base of the root.

- **Where it lies.** `wissensbasis/` in the root: one Markdown file per note, `<title>.md`, in the root of that
  folder or in folders below it.
- **How an app reaches it.** Every app's working directory holds a link named `wissensbasis` to that folder. The
  command `link` writes these links again, together with aios's blocks of `AGENTS.md`.
- **How agents learn of it.** `AGENTS.md` of the root carries a marked block about the knowledge base, written by
  aios. Every agent working in the root reads that file, the apps' agents too.
- **Who writes it.** People and aios: a person through the dashboard or with an editor in `wissensbasis/`, an agent
  through the `aios.py note-…` commands (`note-add`, `note-write`, `note-rename`, `note-move`, `note-remove`,
  `folder-add` and the others). The commands keep titles unique and let links follow a renamed note.
- **Folders are places, not meanings.** A link finds its note in any folder; what belongs together is said by
  links, not by where a file lies.

Because a note is plain Markdown, an existing vault can be copied into `wissensbasis/` or the folder can be opened
as a vault in Obsidian.

An app's own texts may name notes in double square brackets, and aios gives it a way to read those notes as they are now:
see [[An app resolves the links to notes in its own texts]].

## See also

- [[One idea makes one note]] — the rules each note follows
- [[Every change of the knowledge base is kept as a Git version]] — the past of the folder
- [[Every app works only in its own folder]] — why the knowledge base is the only thing apps share
- [[aios writes the marked blocks of AGENTS.md, the user writes the business]] — where the knowledge base block stands

Source: README.md (root table, "Commands", "Notes in an app"); references/zettelkasten.md (opening, "What the user asks", "Folders"); PRODUCT.md, "Product Purpose"
