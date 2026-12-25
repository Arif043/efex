"""What {{title}} keeps: entries with a title, open or done, in one SQLite file of the store. Everything that
happens is also an event, which a workspace may start an automation on."""
from __future__ import annotations

import contextlib
import json
import shutil
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

FILE = "{{name}}.sqlite"
LONGEST = 120  # letters: a longer title fills a row and says less
SCHEMA = """
CREATE TABLE IF NOT EXISTS entries (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, added TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, time TEXT NOT NULL, args TEXT NOT NULL);
"""


class EntryError(Exception):
    """Something the caller did wrong. Its text is shown to people."""


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _titled(title: str) -> str:
    title = " ".join(title.split())
    if not title:
        raise EntryError("An entry needs a title")
    return title


class Entries:
    def __init__(self, folder: Path) -> None:
        self.file = folder / FILE

    @contextlib.contextmanager
    def _db(self):
        """One transaction: all of it is kept, or nothing."""
        self.file.parent.mkdir(parents=True, exist_ok=True)
        db = sqlite3.connect(self.file, timeout=10)
        db.row_factory = sqlite3.Row
        try:
            with db:
                db.executescript(SCHEMA)
                yield db
        finally:
            db.close()

    def _changed(self, number: int, kind: str, sql: str, *values) -> dict:
        with self._db() as db:
            if not db.execute(sql, (*values, number)).rowcount:
                raise EntryError(f"There is no entry {number}")
            entry = dict(db.execute("SELECT * FROM entries WHERE id = ?", (number,)).fetchone())
            if kind:
                self._happened(db, kind, entry)
            return entry

    @staticmethod
    def _happened(db, kind: str, entry: dict) -> None:
        db.execute("INSERT INTO events (type, time, args) VALUES (?, ?, ?)",
                   (kind, _now(), json.dumps({"entry_id": str(entry["id"]), "title": entry["title"]}, ensure_ascii=False)))

    def all(self, words: str = "") -> list[dict]:
        """What is open first, then the newest first. words: only entries whose title holds them."""
        with self._db() as db:
            found = [dict(row) for row in db.execute("SELECT * FROM entries ORDER BY done, id DESC")]
        return [entry for entry in found if words.casefold() in entry["title"].casefold()]

    def one(self, number: int) -> dict:
        found = next((entry for entry in self.all() if entry["id"] == number), None)
        if found is None:
            raise EntryError(f"There is no entry {number}")
        return found

    def add(self, title: str) -> dict:
        with self._db() as db:
            number = db.execute("INSERT INTO entries (title, added) VALUES (?, ?)", (_titled(title), _now())).lastrowid
            entry = dict(db.execute("SELECT * FROM entries WHERE id = ?", (number,)).fetchone())
            self._happened(db, "entry.added", entry)
            return entry

    def rename(self, number: int, title: str) -> dict:
        return self._changed(number, "", "UPDATE entries SET title = ? WHERE id = ?", _titled(title))

    def set_done(self, number: int, done: bool) -> dict:
        return self._changed(number, "entry.done" if done else "", "UPDATE entries SET done = ? WHERE id = ?", int(done))

    def remove(self, number: int) -> None:
        with self._db() as db:
            if not db.execute("DELETE FROM entries WHERE id = ?", (number,)).rowcount:
                raise EntryError(f"There is no entry {number}")

    def events(self, since: int) -> dict:
        """What happened after the event of this number, for a workspace that asks again and again."""
        with self._db() as db:
            rows = db.execute("SELECT * FROM events WHERE id > ? ORDER BY id LIMIT 200", (since,)).fetchall()
        return {"events": [{**dict(row), "args": json.loads(row["args"])} for row in rows], "cursor": rows[-1]["id"] if rows else since}

    def check(self) -> list[str]:
        return [f"OPEN {entry['id']}: the title is longer than {LONGEST} letters. Shorten it with: rename {entry['id']} --title=…"
                for entry in self.all() if len(entry["title"]) > LONGEST]

    def save(self, folder: Path) -> None:
        """A copy of everything into this folder, also while somebody writes: SQLite copies page by page."""
        with self._db() as db, contextlib.closing(sqlite3.connect(folder / FILE)) as copy:
            db.backup(copy)

    def restore(self, folder: Path) -> None:
        if not (folder / FILE).is_file():
            raise EntryError(f"{folder} holds no copy of these entries")
        self.file.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(folder / FILE, self.file)
