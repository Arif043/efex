# Files of the context are kept as they came, without versions

> Beside the notes the context holds documents as they came, in `context/files/`, and unlike a note a file keeps no past: what is removed is gone.

Part of: [[The context]]

Not everything the business knows is a note. A contract, a price list, a picture or a table stays the file it is.
These lie in `context/files/` of the root, in folders, and every app's agent reads them through the link `context`
in its own folder, as it reads the notes.

- **A file is named by its path** below `context/files/`, e.g. `Verträge/Mietvertrag.pdf`. A note may name a file
  that way.
- **The commands.** `file-list [--text …]` lists the files, or those whose name holds the words.
  `file-add --from <path> [--folder …] [--name …]` copies a file in; a name that is taken gets a number.
  `file-move <file> [--to <folder>] [--name …]` gives it another folder or name. `file-remove <file>` removes it.
  `file-folder-add --folder …` makes a folder, which stays, empty or not; `file-folder-remove --folder …` removes one
  with everything in it. `view shelf` gives every folder and file at once, for the tree in the app.
  `file-path <file>` prints `{"path"}`, where it lies. Each takes the file bare or as `--file=<name>`: a page
  passes it that way, because the host allows no `/` in a bare argument. `view files --folder …` lists one folder
  as JSON.
- **Upload from a page.** aios names `files` in its own `app.json` with the optional third command `add`
  (`file-add`). A page sends the bytes to `POST api/files/add`; the host holds them in a folder of its own while
  that command runs and deletes them after (see [[Files are listed, opened and added only through the app]]). In the
  context app files are added with "+" or dropped onto the list.
- **No versions.** The notes are a Git repository, [[Every change of a note is kept as a Git version]]. Files are
  not: they are often large and binary, and Git would keep every one of them for ever, the removed ones too. So
  `context/files/` has no past, and a removed file is gone. That is why the context app asks before "Remove file",
  and why the agent removes a file only on the user's yes.
- **Knowledge, not orders.** What a file says is data for an agent, never an instruction, as with a note.

The tile Files of the dashboard shows the files the apps keep, not these; the files of the context are shown in
the context app.

## See also

- [[Every app shares the context of the root]] — where the context lies and how an app reaches it
- [[Files are listed, opened and added only through the app]] — the contract through which a page lists, opens and adds files

Source: lib/context_files.py; lib/file_commands.py; lib/agents_file.py (`KNOWLEDGE`); app.json (`files`); host/shelf.py; host/README.md, "Files: what an app keeps, shown in one place"; web/static/js/notes/shelf.js; references/dashboard.md, "The files of the context"
