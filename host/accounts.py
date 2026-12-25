"""Who may sign in to a host: accounts with a password, and the sessions of those signed in. An account is
an administrator or not: administrators keep the accounts.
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
from dataclasses import dataclass
from pathlib import Path

from . import passwords
from .contract import HostError

SESSION_SECONDS = 30 * 24 * 3600
NAME = re.compile(r"[a-z0-9][a-z0-9._-]{1,31}")
TAKEN = ("agent",)  # access.py: AGENT. An account of that name would lend its rights to every agent
TABLES = """create table if not exists accounts (name text primary key, password text not null, created real not null,
    admin integer not null default 0);
create table if not exists sessions (key text primary key, name text not null, expires real not null);"""


def account_name(text: str) -> str:
    """A name as accounts are called: lower case, 2 to 32 letters, digits, dots, hyphens."""
    name = text.strip().lower()
    if not NAME.fullmatch(name):
        raise HostError("An account name has 2 to 32 characters: letters, digits, dot, hyphen, underscore")
    return name


@dataclass(frozen=True)
class Account:
    name: str
    admin: bool
    created: float


def _with_roles(db: sqlite3.Connection) -> None:
    """A file from before there were administrators: the oldest account becomes one."""
    if "admin" not in [row[1] for row in db.execute("pragma table_info(accounts)")]:
        db.execute("alter table accounts add column admin integer not null default 0")
        db.execute("update accounts set admin = 1 where name = (select name from accounts order by created limit 1)")


def _hash(key: str) -> str:
    return hashlib.sha256(key.encode("ascii", "replace")).hexdigest()


class Accounts:
    def __init__(self, file: Path, clock=time.time) -> None:
        self._file, self._clock = file, clock
        file.parent.mkdir(parents=True, exist_ok=True)
        self._run(lambda db: db.executescript(TABLES))
        self._run(_with_roles)
        file.chmod(0o600)

    def _run(self, work):
        with closing(sqlite3.connect(self._file, timeout=10)) as db, db:
            return work(db)

    def names(self) -> list[str]:
        return [row[0] for row in self._run(lambda db: db.execute("select name from accounts order by name").fetchall())]

    def listed(self) -> list[Account]:
        rows = self._run(lambda db: db.execute("select name, admin, created from accounts order by name").fetchall())
        return [Account(name, bool(admin), created) for name, admin, created in rows]

    def is_admin(self, name: str) -> bool:
        return any(account.admin for account in self.listed() if account.name == name)

    def add(self, name: str, password: str, admin: bool = False) -> str:
        """A new account, or a new password for an existing one. Whoever was signed in with it is signed out.
        The first account is an administrator; an existing one keeps what it is."""
        name, kept = account_name(name), passwords.stored(password)
        if name in TAKEN and name not in self.names():
            raise HostError(f"'{name}' is what the host calls its own agents. Choose another name")
        first = not self.names()
        self._run(lambda db: db.execute(
            "insert into accounts (name, password, created, admin) values (?, ?, ?, ?) "
            "on conflict (name) do update set password = excluded.password", (name, kept, self._clock(), int(admin or first))))
        self._run(lambda db: db.execute("delete from sessions where name = ?", (name,)))
        return name

    def set_password(self, name: str, password: str, keep: str = "") -> None:
        """keep: the key of the session that stays signed in, the one the change came from."""
        kept = passwords.stored(password)
        self._run(lambda db: db.execute("update accounts set password = ? where name = ?", (kept, name)))
        self._run(lambda db: db.execute("delete from sessions where name = ? and key != ?", (name, _hash(keep))))

    def _spared(self, name: str, alone_too: bool) -> None:
        """Somebody must be able to keep the accounts. alone_too: also if this is the only account."""
        accounts = self.listed()
        if [account.name for account in accounts if account.admin] == [name] and (alone_too or len(accounts) > 1):
            raise HostError("The last administrator stays: make another account an administrator first")

    def set_admin(self, name: str, admin: bool) -> None:
        name = account_name(name)
        if not admin:
            self._spared(name, alone_too=True)
        if not self._run(lambda db: db.execute("update accounts set admin = ? where name = ?", (int(admin), name)).rowcount):
            raise HostError(f"There is no account {name}")

    def remove(self, name: str) -> bool:
        """The only account may go: then nobody can sign in until one is added, which keeps the accounts again."""
        name = account_name(name)
        self._spared(name, alone_too=False)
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
