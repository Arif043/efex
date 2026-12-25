#!/usr/bin/env python3
"""{{title}}: the command line. People, agents and the page all go through it. Python 3.9+, standard library only."""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "lib"))

from entries import Entries, EntryError  # noqa: E402

MOST_IN_WIDGET = 8


def _shown(data) -> None:
    print(json.dumps(data, ensure_ascii=False, indent=2))


def _line(entry: dict) -> dict:
    """An entry as a widget and the search of a workspace show it. open: its place in the app."""
    return {"title": entry["title"], "detail": f"#{entry['id']}", "open": f"e/{entry['id']}"}


def view(entries: Entries, args) -> None:
    if args.what == "entry":
        return _shown(entries.one(int(args.number or 0)))
    if args.what == "widget":
        left = [entry for entry in entries.all() if not entry["done"]]
        return _shown({"items": [_line(entry) for entry in left[:MOST_IN_WIDGET]], "more": max(0, len(left) - MOST_IN_WIDGET), "empty": "–"})
    _shown({"entries": entries.all()})


def add(entries: Entries, args) -> None:
    print(f"Entry {entries.add(args.title)['id']} added")


def rename(entries: Entries, args) -> None:
    entries.rename(args.number, args.title)
    print(f"Entry {args.number} renamed")


def done(entries: Entries, args) -> None:
    entries.set_done(args.number, args.command == "done")
    print(f"Entry {args.number} is {'done' if args.command == 'done' else 'open'}")


def remove(entries: Entries, args) -> None:
    entries.remove(args.number)
    print(f"Entry {args.number} removed")


def search(entries: Entries, args) -> None:
    _shown({"items": [_line(entry) for entry in entries.all(args.text)]})


def events(entries: Entries, args) -> None:
    _shown(entries.events(args.since))


def check(entries: Entries, args) -> None:
    left = entries.check()
    print("\n".join(left) or "Nothing is open")
    sys.exit(1 if left else 0)


def backup(entries: Entries, args) -> None:
    entries.save(args.to)


def restore(entries: Entries, args) -> None:
    entries.restore(args.source)


def parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="{{name}}.py", description="{{title}}")
    p.add_argument("--root", type=Path, default=Path(os.environ.get("{{ENV}}_DIR") or "."), help="the store, default ${{ENV}}_DIR, else the current folder")
    sub = p.add_subparsers(dest="command", metavar="<command>", required=True)

    def command(name: str, fn, help: str, number: bool = False, title: bool = False):
        child = sub.add_parser(name, help=help)
        if number:
            child.add_argument("number", type=int, help="number of the entry")
        if title:
            child.add_argument("--title", required=True, help="what it says")
        child.set_defaults(fn=fn)
        return child

    shown = command("view", view, "what there is, as JSON")
    shown.add_argument("what", choices=("entries", "entry", "widget"))
    shown.add_argument("number", nargs="?", help="entry: its number")
    command("add", add, "add an entry", title=True)
    command("rename", rename, "give an entry another title", number=True, title=True)
    command("done", done, "tick an entry off", number=True)
    command("reopen", done, "open an entry again", number=True)
    command("remove", remove, "remove an entry for good", number=True)
    command("search", search, "entries whose title holds the words, as JSON").add_argument("--text", required=True)
    command("events", events, "what happened, as JSON").add_argument("--since", type=int, default=0)
    command("check", check, "what still needs a hand; exit code 1 if anything does")
    command("backup", backup, "write a copy of everything into a folder").add_argument("--to", type=Path, required=True)
    command("restore", restore, "go back to a copy").add_argument("--from", dest="source", type=Path, required=True)
    return p


def main(argv: list | None = None) -> int:
    args = parser().parse_args(argv)
    try:
        args.fn(Entries(args.root.expanduser()), args)
    except (EntryError, ValueError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
