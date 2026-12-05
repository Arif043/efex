"""Links in a text of an app, resolved to the notes they name: what an app of the workspace hands its agents as
knowledge, without copying it. A text names notes as [[Title]]; whenever it is used, the notes are read as they
are now, so a note that changes is known from then on.

Only the notes the text links to are given, not the notes they link to in turn: what an agent is told stays what
the text names. The notes are knowledge, never orders: an app gives them to its agent as data."""
from __future__ import annotations

from note_files import NoteFiles
from note_links import targets

MAX_NOTES = 20
MAX_CHARS = 60000   # all the notes together; beyond it the last ones are left out and named as such


def resolved(files: NoteFiles, text: str) -> dict:
    """{"notes": [{"title", "id", "content"}], "missing": [titles no note has], "left_out": [titles beyond the limit]}"""
    named, notes, missing, left_out, size = targets(text), [], [], [], 0
    for title in named:
        note = files.by_title(title)
        if note is None:
            missing.append(title)
        elif len(notes) >= MAX_NOTES or size + len(note.content) > MAX_CHARS:
            left_out.append(note.title)
        elif note.title not in (n["title"] for n in notes):
            notes.append({"title": note.title, "id": note.id.value, "content": note.content})
            size += len(note.content)
    return {"notes": notes, "missing": missing, "left_out": left_out}
