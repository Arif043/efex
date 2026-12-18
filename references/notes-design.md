# Design

The context app looks and behaves like the workspace and every other app: it is built from the design
system of the host (`host/web/ui/`, documented in `host/README.md`). This file names only what is the
context app's own. Rewritten on 2026-11-30, when the app moved onto the design system; the look before
that (its own lists, buttons and colours) is gone.

## From the design system

- Every control is a widget: `ui-group`, `ui-row`, `ui-fold`, `ui-button`, `ui-select`, `ui-segmented`,
  `ui-toggles`, `ui-input`, `ui-empty`, `ui-note`. No native control is styled here.
- Colours, sizes, type and the two densities (compact with a pointer, larger on a touch screen) come from
  `ui/tokens.js`. Light and dark follow the scheme in force.
- A widget that is missing is added to the design system, not here.

## The context app's own

| What | Value | Why |
|---|---|---|
| Accent | `--ui-accent`: `#6b4ee6` light, `#8b6cef` dark | the app's one colour of its own |
| Links in a note | `--link`: `#5a3fd0` light, `#a88bff` dark | the accent, a step darker or lighter so text reaches 4.5:1 |
| Reading face | `ui-serif, "New York", "Iowan Old Style", "Palatino Linotype", Georgia, serif` | a note is read like a page; chosen by the owner with the first design |
| Reading column | at most 640 px, 1.125rem / 1.7 | 65 to 75 characters in a line |
| Graph | ground `#f7f7fa` / `#19191c`, points `#8a8a92` / `#8e8e96`, lines `#a4a4b0` / `#4a4a52` | a quiet field the accent stands out on |
| Code | strings green, values orange, calls blue, types teal, keys rose (`styles-reading.js`) | the one place with more hues |

## Rules

**The Line Form Rule.** What a link is shows in its line, not in colour alone: a link to a note that exists is
solid, one to a note not written yet is dashed; a note nobody links is a hollow dot, in the list and in the
graph.

**The Two Voices Rule.** The app speaks in the system's sans, a note in the serif. Nothing else is set in the
serif: no control, no list, no heading of the app.

**The Graph Beside the Page.** Beside every open note stands the graph of what it is linked with, the open
note in the middle. Without an open note the graph of everything is the page.

## Layout

Under the large title "Kontext" a segmented control switches between the notes, the files and the agent ("Notizen |
Dateien | Agent"). The tab Agent shows the chat with the workspace's agent across the middle (`agent-chat wide`),
the same conversation as the chat beside the notes, whose button is then not shown. The files half has two columns: every folder as a tree at the side (`ui-fold`, as the notes have
it, each with "+" to add files or a whole folder into it and a way to remove it; a file is dragged onto a folder, files from the
computer are dropped onto the list or a folder) and the open file across the whole middle under one line with its
name and its actions (a PDF at the width of its page, without the viewer's thumbnails; a picture as large as there
is room; a text in a column of reading width). What
follows is the notes half.

Three columns: all notes with their folders (300 px), the note, and what stands beside it (300 to 380 px).
The app measures the place it is given, not the window (container queries), because a workspace mounts it
beside a dock:

| Width of the app | What changes |
|---|---|
| up to 1340 px | the columns at the sides narrow (260 px, 300 px) |
| up to 1160 px | what stands beside the note moves below it |
| up to 700 px | one column: the list, or the note; the tabs show icons only |
| from 1640 px | with the chat open, a fourth column holds it |

## Motion

Only what the design system moves (a pressed button, the field of the tabs, a fold opening) and the graph
settling into place. Nothing moves for whoever asked for less motion.
