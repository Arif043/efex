"""Who may sign in to a host a team uses: accounts with a password, and the sessions of those signed in.
One SQLite file beside the data of the host. Of a session only a hash of its key is kept, so the file
alone lets nobody in."""
from __future__ import annotations

import hashlib
import re
import secrets
import sqlite3
import threading
import time
from contextlib import closing
from pathlib import Path

from . import passwords
from .contract import HostError

SESSION_SECONDS = 30 * 24 * 3600
NAME = re.compile(r"[a-z0-9][a-z0-9._-]{1,31}")
TABLES = """create table if not exists accounts (name text primary key, password text not null, created real not null);
create table if not exists sessions (key text primary key, name text not null, expires real not null);"""


def account_name(text: str) -> str:
    """A name as accounts are called: lower case, 2 to 32 letters, digits, dots, hyphens."""
    name = text.strip().lower()
    if not NAME.fullmatch(name):
        raise HostError("An account name has 2 to 32 characters: letters, digits, dot, hyphen, underscore")
    return name


def _hash(key: str) -> str:
    return hashlib.sha256(key.encode("ascii", "replace")).hexdigest()


class Accounts:
    def __init__(self, file: Path, clock=time.time) -> None:
        self._file, self._clock = file, clock
        file.parent.mkdir(parents=True, exist_ok=True)
        self._run(lambda db: db.executescript(TABLES))
        file.chmod(0o600)

    def _run(self, work):
        with closing(sqlite3.connect(self._file, timeout=10)) as db, db:
            return work(db)

    def names(self) -> list[str]:
        return [row[0] for row in self._run(lambda db: db.execute("select name from accounts order by name").fetchall())]

    def add(self, name: str, password: str) -> str:
        """A new account, or a new password for an existing one. Whoever was signed in with it is signed out."""
        name, kept = account_name(name), passwords.stored(password)
        self._run(lambda db: db.execute("insert or replace into accounts values (?, ?, ?)", (name, kept, self._clock())))
        self._run(lambda db: db.execute("delete from sessions where name = ?", (name,)))
        return name

    def remove(self, name: str) -> bool:
        name = account_name(name)
        self._run(lambda db: db.execute("delete from sessions where name = ?", (name,)))
        return self._run(lambda db: db.execute("delete from accounts where name = ?", (name,)).rowcount) > 0

    def verified(self, name: str, password: str) -> str | None:
        """The account's name if the password is right."""
        found = self._run(lambda db: db.execute("select name, password from accounts where name = ?", (name.strip().lower(),)).fetchone())
        right = passwords.fits(password, found[1] if found else passwords.nobody())
        return found[0] if found and right else None

    def open(self, name: str) -> str:
        """Signs the account in. The key is handed out once and never kept."""
        key, now = secrets.token_urlsafe(32), self._clock()
        self._run(lambda db: db.execute("delete from sessions where expires < ?", (now,)))
        self._run(lambda db: db.execute("insert into sessions values (?, ?, ?)", (_hash(key), name, now + SESSION_SECONDS)))
        return key

    def who(self, key: str) -> str | None:
        """Whose session this key belongs to, if it still holds."""
        query = "select name from sessions where key = ? and expires > ?"
        found = self._run(lambda db: db.execute(query, (_hash(key), self._clock())).fetchone()) if key else None
        return found[0] if found else None

    def close(self, key: str) -> None:
        self._run(lambda db: db.execute("delete from sessions where key = ?", (_hash(key),)))


class Throttle:
    """Slows guessing: after some wrong tries for one name from one place, nothing is checked for a while."""

    def __init__(self, tries: int = 5, seconds: float = 300, clock=time.monotonic) -> None:
        self._tries, self._seconds, self._clock = tries, seconds, clock
        self._failed: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def blocked(self, who: str) -> bool:
        with self._lock:
            recent = [at for at in self._failed.get(who, []) if at > self._clock() - self._seconds]
            self._failed[who] = recent
            return len(recent) >= self._tries

    def failed(self, who: str) -> None:
        with self._lock:
            self._failed.setdefault(who, []).append(self._clock())

    def passed(self, who: str) -> None:
        with self._lock:
            self._failed.pop(who, None)
