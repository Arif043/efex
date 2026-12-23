"""What efex itself keeps in a root, as a part of a backup: the context (notes with their versions, files), the
workspace's database (inbox, runs, chats, the sealed vault), the accounts, efex.json and AGENTS.md.

It lies in the backup beside the apps, in a folder no app can be named like. Databases are copied through
SQLite's own backup, so a copy is whole also while the host writes. Brought back are the context, the database,
AGENTS.md and the settings of efex.json. Two things stay as they are now: the list of apps, because a list of
before may name skills that are gone, and the accounts, because nobody is to be locked out by a password of
before; both lie in the backup for whoever sets a workspace up again by hand."""
from __future__ import annotations

import json
import shutil
import sqlite3
from contextlib import closing
from pathlib import Path

import desk
import shared
from root import FILE, Root, RootError

FOLDER = "_workspace"  # in a backup; an app's name never begins with "_"
ACCOUNTS = "accounts.sqlite"
AGENTS = "AGENTS.md"
PLAIN, STORES = (FILE, AGENTS), (desk.FILE, ACCOUNTS)
BROKEN = (OSError, sqlite3.Error, ValueError)  # what saving or bringing back may fail with


def _copied(source: Path, target: Path) -> None:
    """A SQLite file as it is at this moment, into another; the target may be in use."""
    with closing(sqlite3.connect(source, timeout=10)) as old, closing(sqlite3.connect(target, timeout=10)) as new:
        old.backup(new)


def save(root: Root, target: Path) -> None:
    target.mkdir()
    for name in PLAIN:
        if (root.folder / name).is_file():
            shutil.copy2(root.folder / name, target / name)
    for name in STORES:
        if (root.folder / name).is_file():
            _copied(root.folder / name, target / name)
    if shared.folder(root).is_dir():
        shutil.copytree(shared.folder(root), target / shared.FOLDER, symlinks=True)


def _context(root: Root, source: Path) -> None:
    """The context is put in place as a whole: copied beside it first, then swapped."""
    place = shared.folder(root)
    fresh, before = place.with_name(f".{place.name}.restoring"), place.with_name(f".{place.name}.before")
    for left in (fresh, before):
        shutil.rmtree(left, ignore_errors=True)
    shutil.copytree(source, fresh, symlinks=True)
    if place.exists():
        place.rename(before)
    fresh.rename(place)
    shutil.rmtree(before, ignore_errors=True)


def restore(root: Root, source: Path) -> list[str]:
    """Brings back what the backup holds of the workspace, and says what that was."""
    if not source.is_dir():
        raise RootError("This backup holds no copy of the workspace itself")
    done = []
    try:
        if (source / shared.FOLDER).is_dir():
            _context(root, source / shared.FOLDER)
            done.append("the context")
        if (source / desk.FILE).is_file():
            _copied(source / desk.FILE, root.folder / desk.FILE)
            done.append("inbox, runs, chats and vault")
        if (source / AGENTS).is_file():
            shutil.copy2(source / AGENTS, root.folder / AGENTS)
            done.append("the business")
        if (source / FILE).is_file():
            root.take(json.loads((source / FILE).read_text(encoding="utf-8")))
            done.append("automations and settings")
    except BROKEN as error:
        raise RootError(f"The workspace was not restored as a whole: {error}" + (f" (restored before it: {', '.join(done)})" if done else "")) from None
    return done
