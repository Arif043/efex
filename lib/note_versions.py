"""The past of the notes as commands: every writing command leaves a version, a note's versions are
listed, and a note is put back to one of them, also a note that was removed (note_history.py keeps them).

Who it was is told by where the command comes from: the agent of the workspace (its processes carry HOST_CHAT),
a person in the dashboard (the host names them as HOST_USER), or whoever sits at this terminal."""
from __future__ import annotations

import contextlib
import getpass
import io
import os

import shared
from note_commands import _book, files_of
from note_history import AGENT, OUTSIDE, History
from root import Root, RootError

SHOWN = 12  # letters of a version's name that are enough to name it


def actor() -> str:
    if os.environ.get("HOST_CHAT"):
        return AGENT
    return os.environ.get("HOST_USER") or getpass.getuser()


def _history(root: Root) -> History:
    return History(shared.notes(root))


def versioned(command):
    """The command, with what it changed kept as a version under the words it prints. What somebody changed
    without efex since the last look is kept first, as a version of its own."""
    def run(root: Root, args) -> None:
        history, said = _history(root), io.StringIO()
        history.kept("Changed outside efex", OUTSIDE)
        try:
            with contextlib.redirect_stdout(said):
                command(root, args)
        finally:
            print(said.getvalue(), end="")
            history.kept(said.getvalue().strip().splitlines()[0] if said.getvalue().strip() else "Notes changed", actor(),
                         separate=getattr(args, "if_revision", None) is not None)
    return run


def _path(root: Root, reference: str) -> str:
    files = files_of(root)
    return str(files.path_of(files.get(reference)).relative_to(files.folder))


def history(root: Root, args) -> None:
    found = versions(root, args.note)["versions"]
    for entry in found:
        print(f"{entry['version'][:SHOWN]}  {entry['time'].replace('T', ' ')}  {entry['who']}: {entry['what']}")
    print(f"\n{len(found)} version(s). Put the note back to one: note-restore \"{args.note}\" --to <version>" if found else "No version is kept of this note.")


def _gone(root: Root, title: str) -> dict:
    found = next((entry for entry in _history(root).removed() if entry["title"].casefold() == title.casefold()), None)
    if found is None:
        raise RootError(f"No note {title!r}, and none of that title was removed")
    return found


def restore(root: Root, args) -> None:
    """Puts a note back to an earlier version; a note that was removed is there again as it last was. The note
    as it is now stays a version too: nothing is lost by going back."""
    files, book, kept = files_of(root), _book(root), _history(root)
    if files.by_title(args.note) or any(note.id.value == args.note for note in files.all()):
        note = files.get(args.note)
        found = next((entry for entry in kept.of(_path(root, args.note)) if args.to and entry["version"].startswith(args.to)), None)
        if found is None:
            raise RootError(f"No version '{args.to or ''}' of this note. See: note-history \"{note.title}\"")
        book.write(note, kept.at(found["version"], found["path"]))
        return print(f"Note {note.id.value} put back to its version of {found['time'].replace('T', ' ')}: {note.title}")
    gone = _gone(root, args.note)
    note = book.add(gone["title"], kept.at(gone["version"], gone["path"]), gone["folder"])
    print(f"Note {note.id.value} is there again: {note.title}")


def versions(root: Root, reference: str) -> dict:
    settle(root)  # what an editor changed since is part of the past that is shown
    return {"versions": _history(root).of(_path(root, reference))}


def version(root: Root, reference: str, wanted: str) -> dict:
    """One version of a note: what it said, and what it changed."""
    kept = _history(root)
    found = next((entry for entry in kept.of(_path(root, reference)) if wanted and entry["version"].startswith(wanted)), None)
    if found is None:
        raise RootError("No such version of this note")
    return {**found, "content": kept.at(found["version"], found["path"]), "changed": kept.changed(found["version"], found["path"])}


def removed(root: Root) -> dict:
    settle(root)
    return {"notes": _history(root).removed()}


def settle(root: Root) -> None:
    """Keeps what somebody changed without efex. Called when the notes are looked at."""
    _history(root).kept("Changed outside efex", OUTSIDE)
