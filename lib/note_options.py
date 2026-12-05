"""The commands of the knowledge base as the command line offers them: what each does, an example that runs
as it stands, and its options."""
from __future__ import annotations

import argparse

import note_commands as notes
import note_versions as past

LINES = 'the content line by line, for a call that must stay on one line: --line="# Title" --line="" --line="Text"'

# command: (summary, example, function)
GUIDE = {
    "note-list": ("every note of the knowledge base with how it is linked", "note-list --alone", notes.listed),
    "note-show": ("one note with its links and what links to it", 'note-show "Rechnungen werden nach 14 Tagen gemahnt"', notes.show),
    "note-search": ("notes that hold all the words", 'note-search --text "Mahnung Frist"', notes.search),
    "note-resolve": ("the notes a text links to as [[Title]], as JSON, read as they are now; for an app that hands them to its agent",
                     'note-resolve --text "Preise: [[Preisliste 2027]]"', notes.resolve),
    "note-add": ("a new note (content from --line, --text or the input)",
                 'note-add --title "Rechnungen werden nach 14 Tagen gemahnt" --folder "Finanzen/Mahnwesen" --line="# Rechnungen werden nach 14 Tagen gemahnt"', past.versioned(notes.add)),
    "note-write": ("replace the content of a note (--line, --text or the input); what it said before stays a version (note-history)",
                   'note-write "Mahnwesen" --line="# Mahnwesen" --line="" --line="- [[Rechnungen werden nach 14 Tagen gemahnt]]"', past.versioned(notes.write)),
    "note-rename": ("give a note another title; links to it follow", 'note-rename "Mahnwesen" --title "Mahnungen"', past.versioned(notes.rename)),
    "note-move": ("put a note into another folder; the folder is made if it is not there", 'note-move "Mahnwesen" --to "Finanzen"', past.versioned(notes.move)),
    "note-remove": ("remove a note; links to it lead to nothing afterwards", 'note-remove "Mahnwesen"', past.versioned(notes.remove)),
    "note-history": ("the versions kept of a note: when, by whom, what was done", 'note-history "Mahnwesen"', past.history),
    "note-restore": ("put a note back to an earlier version, or bring back a note that was removed", 'note-restore "Mahnwesen" --to 3f2a9c1d04be', past.versioned(past.restore)),
    "note-check": ("what breaks the rules of the knowledge base; no app is looked at", "note-check", notes.check),
    "note-review": ("input package for the independent reviewer of notes just written", 'note-review "Mahnwesen" "Zahlungsziel"', notes.review),
    "folder-add": ("a new folder in the knowledge base, with the folders above it", 'folder-add --folder "Finanzen/Mahnwesen"', past.versioned(notes.folder_added)),
    "folder-rename": ("another name or place for a folder; what is in it goes with it", 'folder-rename --folder "Finanzen" --to "Buchhaltung"', past.versioned(notes.folder_renamed)),
    "folder-remove": ("remove a folder of the knowledge base with everything in it", 'folder-remove --folder "Finanzen/Alt"', past.versioned(notes.folder_removed)),
}


def _note(p: argparse.ArgumentParser) -> None:
    p.add_argument("note", help="the exact title of the note (or its id, as a page names it)")


def _content(p: argparse.ArgumentParser) -> None:
    p.add_argument("--text", help="the content; without it and without --line it is read from the input")
    p.add_argument("--line", action="append", help=LINES)


def _list(p: argparse.ArgumentParser) -> None:
    p.add_argument("--alone", action="store_true", help="only notes that link to nothing and nothing links to")


def _search(p: argparse.ArgumentParser) -> None:
    p.add_argument("--text", required=True, help="the words; a note must hold all of them")


def _add(p: argparse.ArgumentParser) -> None:
    p.add_argument("--title", required=True, help="names the one idea of the note precisely; unique, it becomes the name of the file")
    p.add_argument("--folder", default="", help='the folder it lies in, made if it is not there: "Finance/Dunning"; default the top')
    _content(p)


def _write(p: argparse.ArgumentParser) -> None:
    _note(p)
    _content(p)


def _rename(p: argparse.ArgumentParser) -> None:
    _note(p)
    p.add_argument("--title", required=True, help='the new title; unique, and none of [ ] | # ^ / \\ : * ? " < > in it')


def _move(p: argparse.ArgumentParser) -> None:
    _note(p)
    p.add_argument("--to", required=True, help='the folder; "" is the top')


def _restore(p: argparse.ArgumentParser) -> None:
    _note(p)
    p.add_argument("--to", help="the version, as note-history names it; left out for a note that was removed: it comes back as it last was")


def _review(p: argparse.ArgumentParser) -> None:
    p.add_argument("notes", nargs="+", help="exact titles of the notes written or changed in this run")


def _folder(p: argparse.ArgumentParser) -> None:
    p.add_argument("--folder", required=True, help='the folder, from the top down: "Finance/Dunning"')


def _folder_rename(p: argparse.ArgumentParser) -> None:
    _folder(p)
    p.add_argument("--to", required=True, help='the new path, from the top down: "Books/Dunning"')


OPTIONS = {"note-list": _list, "note-show": _note, "note-search": _search, "note-resolve": _content, "note-add": _add, "note-write": _write,
           "note-rename": _rename, "note-move": _move, "note-remove": _note, "note-history": _note, "note-restore": _restore, "note-review": _review,
           "folder-add": _folder, "folder-rename": _folder_rename, "folder-remove": _folder}
