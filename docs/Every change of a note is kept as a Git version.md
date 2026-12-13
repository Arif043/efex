# Every change of a note is kept as a Git version

> `context/notes/` is a Git repository of its own, and every change of a note becomes a version with who made it.

Part of: [[The context]]

The past of the notes lies in `context/notes/.git`. Only aios writes it. The repository is made the first
time a note changes, provided Git is installed on the computer, and it has no remote: nothing is pushed anywhere.

Every change made through aios is kept as a version, together with who made it. Two commands use that past:

| Task | Command |
|---|---|
| List the versions of a note | `note-history <note>` |
| Put a note back to an earlier version | `note-restore <note> --to <version>` |
| Bring back a note that was removed | `note-restore <note>` |

In the context app the same past is reached from beside an open note: the button "History" stands under
the note's links, above "Remove note".

This matters because `note-write` replaces the whole content of a note: what stood there before is gone from the
file. The version history is where it can still be found.

Only the notes have this past. The files of the context keep no versions: a file that is removed is gone (see
[[Files of the context are kept as they came, without versions]]).

## See also

- [[Every app shares the context of the root]] — the folder whose past this is
- [[aios holds no state of its own]] — why the history lies in the root, not in aios

Source: README.md, root table (`context/notes/.git`) and "Commands" (row "The notes of the context"); lib/note_history.py; web/static/js/notes/note.js (`beside`); references/zettelkasten.md, "What the commands cannot see"
