# The context app keeps its own accent and a serif for notes

> Built from the design system like every app, the context app adds only a violet accent and a serif in which notes are read.

Part of: [[The context]]

The app's tile is "Kontext". Under its large title a segmented control switches between "Notizen" and "Dateien".
The notes: all notes at the side, one note read or written, the graph of its links. The files: every folder as a tree at
the side and the open file across the whole middle (see [[Files of the context are kept as they came, without versions]]). Every
control in it is a widget of the design system (`ui-group`, `ui-row`, `ui-fold`, `ui-button`, `ui-select`,
`ui-segmented`, `ui-toggles`, `ui-input`, `ui-empty`, `ui-note`); colours, sizes, type and both densities come from
`ui/tokens.js`. It moved onto the design system on 2026-11-30; its earlier look is gone.

**What is its own** (`references/notes-design.md`):

| What | Value |
|---|---|
| Accent | `--ui-accent`: `#6b4ee6` light, `#8b6cef` dark |
| Links in a note | `--link`: `#5a3fd0` light, `#a88bff` dark, the accent a step darker or lighter so text reaches 4.5:1 |
| Reading face | `ui-serif, "New York", "Iowan Old Style", "Palatino Linotype", Georgia, serif`, chosen by the owner with the first design |
| Reading column | at most 640 px, 1.125rem / 1.7, for 65 to 75 characters in a line |
| Graph | ground `#f7f7fa` / `#19191c`, points `#8a8a92` / `#8e8e96`, lines `#a4a4b0` / `#4a4a52` |
| Code | strings green, values orange, calls blue, types teal, keys rose |

**Its rules.**

- *Two voices:* the app speaks in the system's sans, a note in the serif. No control, list or heading of the app is
  set in the serif.
- *Line form:* a link to a note that exists is solid, one to a note not written yet is dashed; a note nobody links
  is a hollow dot, in the list and in the graph.
- *The graph beside the page:* beside every open note stands the graph of what it is linked with, the open note in
  the middle. Without an open note, the graph of everything is the page.

**Layout.** For the notes three columns: the notes with their folders (300 px), the note, and what stands beside it (300 to
380 px). The app measures the place it is given, not the window, because it may be mounted beside a dock: up to
1160 px what stands beside moves below the note, up to 700 px only one column is left, from 1640 px with the chat
open a fourth column holds it.

## See also

- [[An app's own is its accent, nothing else]] — the rule this app keeps, and where it goes further
- [[Every app builds from the widgets of the design system]] — what it takes unchanged
- [[Every change of a note is kept as a Git version]] — the History beside an open note

Source: references/notes-design.md (all sections); PRODUCT.md, "Capabilities and Constraints"; host/README.md, "The design system" (rules)
