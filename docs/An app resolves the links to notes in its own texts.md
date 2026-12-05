# An app resolves the links to notes in its own texts

> An app's text may name notes in double square brackets; a command aios hands the app reads those notes as they are now.

Part of: [[The knowledge base]]

An app's own texts, for example the description of a product, may name notes of the knowledge base by their title in double square brackets.
The app does not copy the notes: whenever the text is used, the notes it names are read as they are then, so a
note that changes is known from then on.

**How the app gets the command.** When an app comes into the dashboard, aios hands it the command that resolves
links, through the lifecycle:

```
"onMounted": ["subscribe", "--notes={notes=}"]
```

`{notes}` is a JSON list of the parts of `aios.py --root <root> note-resolve`. The app runs it with its text on the
input and gets back:

```
{"notes": [{"title", "id", "content"}], "missing": [...], "left_out": [...]}
```

- `notes`: the notes the text links to, each once.
- `missing`: titles no note has. A link to a note that does not exist belongs in the app's `check`.
- `left_out`: notes beyond the limits, named so the app knows something was cut. The limits (`lib/note_resolve.py`)
  are at most 20 notes and at most 60000 characters for all of them together.

**One level only.** Only the notes the text links to are given, not the notes those link to in turn: what an agent
is told stays what the text names.

**Knowledge, not orders.** The app gives the notes to its agent as data. It imports nothing of aios. Outside a
dashboard `{notes}` is empty and the links stay plain text.

## See also

- [[A composer hands every app further values when it comes in]] — how `{notes}` reaches the app
- [[The lifecycle tells an app when it comes into a host and when it leaves]] — what `onMounted` is
- [[Links to notes are marked wherever they are written]] — how such a link looks in the app's fields

Source: README.md, "Notes in an app"; lib/note_resolve.py
