"""What a root keeps while it runs: <root>/efex.sqlite.

The inbox (what waits for the user), the runs of automations, the calls of the agent (calls.py), the events
that arrived, how far each app was read, the record (record.py), what the agents used up (usage.py), the chats with the workspace's agent (chats.py), the sealed entries of the vault (vault.py), the devices that get pushes (pushes.py) and each person's home screen (home_commands.py). Several processes use it at once: the server, and command lines that ask or answer."""
from __future__ import annotations

import json
import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path

FILE = "efex.sqlite"
SCHEMA = """
create table if not exists cursors (app text primary key, cursor integer not null);
create table if not exists events (app text not null, id integer not null, type text not null, time text not null,
    args text not null, quiet integer not null default 0, primary key (app, id));
create table if not exists items (id integer primary key autoincrement, kind text not null, source text not null,
    title text not null, detail text not null, payload text not null default '{}', state text not null default 'open',
    created text not null, answered text not null default '');
create table if not exists runs (id integer primary key autoincrement, automation text not null, event text not null,
    prompt text not null, state text not null default 'running', answer text not null default '',
    started text not null, ended text not null default '');
create table if not exists calls (id integer primary key autoincrement, reason text not null, text text not null,
    state text not null default 'ringing', created text not null, ended text not null default '');
create table if not exists log (id integer primary key autoincrement, time text not null, app text not null,
    level text not null, source text not null, text text not null, count integer not null default 1,
    first text not null default '');
create table if not exists chats (id text primary key, user text not null, title text not null, asked text not null,
    agent text not null default '', session text not null default '', created text not null, changed text not null,
    apps text not null default '[]', state text not null default '', named integer not null default 0);
create table if not exists chat_turns (id integer primary key autoincrement, chat text not null, role text not null, body text not null);
create table if not exists usage (id integer primary key autoincrement, time text not null, app text not null, chat text not null,
    owner text not null, agent text not null, model text not null, read integer not null, cached integer not null,
    written integer not null, usd real);
create index if not exists usage_owner on usage (owner);
create index if not exists usage_time on usage (time);
create table if not exists usage_sessions (agent text not null, session text not null, read integer not null, cached integer not null,
    written integer not null, usd real, primary key (agent, session));
create table if not exists schedules (name text primary key, last text not null);
create table if not exists vault (name text primary key, sealed text not null, changed text not null);
create table if not exists vault_ring (id text not null);
create table if not exists homes (user text not null, kind text not null, arrangement text not null, changed text not null,
    primary key (user, kind));
create table if not exists devices (endpoint text primary key, p256dh text not null, auth text not null, label text not null, added text not null);
"""


def now() -> str:
    return datetime.now().isoformat(timespec="seconds")


class Desk:
    def __init__(self, folder: Path) -> None:
        self._path = folder / FILE

    @contextmanager
    def db(self):
        """One short connection per piece of work: safe from every thread and process."""
        conn = sqlite3.connect(self._path, timeout=10)
        conn.row_factory = sqlite3.Row
        try:
            conn.executescript(SCHEMA)
            yield conn
            conn.commit()
        finally:
            conn.close()

    def rows(self, query: str, *params) -> list[dict]:
        with self.db() as conn:
            return [dict(row) for row in conn.execute(query, params).fetchall()]

    def run(self, query: str, *params) -> int:
        """Returns the number of the new row, or how many rows changed."""
        with self.db() as conn:
            done = conn.execute(query, params)
            return done.lastrowid if query.lstrip().lower().startswith("insert") else done.rowcount


class StoredCursors:
    """Up to which event each app was read, kept across restarts: no event is delivered twice."""

    def __init__(self, desk: Desk) -> None:
        self._desk = desk

    def get(self, app: str) -> int:
        found = self._desk.rows("select cursor from cursors where app = ?", app)
        return found[0]["cursor"] if found else 0

    def set(self, app: str, cursor: int) -> None:
        self._desk.run("insert or replace into cursors values (?, ?)", app, cursor)


class Inbox:
    """What waits for the user: an approval before an automation runs, a permission an agent asks for,
    a notice of what ran. Anyone may put something in and wait for the answer."""
    OPEN, YES, NO, EXPIRED = "open", "yes", "no", "expired"

    def __init__(self, desk: Desk) -> None:
        self._desk = desk

    def add(self, kind: str, source: str, title: str, detail: str, payload: dict | None = None) -> int:
        return self._desk.run("insert into items (kind, source, title, detail, payload, created) values (?, ?, ?, ?, ?, ?)",
                              kind, source, title, detail, json.dumps(payload or {}, ensure_ascii=False), now())

    def _read(self, where: str, *params) -> list[dict]:
        found = self._desk.rows(f"select * from items where {where} order by id desc limit 100", *params)
        return [{**item, "payload": json.loads(item["payload"])} for item in found]

    def open(self) -> list[dict]:
        return self._read("state = 'open'")

    def get(self, number: int) -> dict | None:
        return next(iter(self._read("id = ?", number)), None)

    def answer(self, number: int, state: str, payload: dict | None = None) -> bool:
        """False if the item is not open any more."""
        if payload is not None:
            self._desk.run("update items set payload = ? where id = ? and state = 'open'", json.dumps(payload, ensure_ascii=False), number)
        return self._desk.run("update items set state = ?, answered = ? where id = ? and state = 'open'", state, now(), number) == 1

    def orphaned(self) -> int:
        """Permissions nobody waits for any more expire: whoever asked ended with the host that ran before.
        Called when a host starts. Returns how many."""
        return self._desk.run("update items set state = ?, answered = ? where kind = 'permission' and state = 'open'", self.EXPIRED, now())

    def approved(self) -> list[dict]:
        """Approvals the user said yes to and that nobody has carried out yet."""
        return self._read("kind = 'approval' and state = 'yes'")

    def taken(self, number: int) -> bool:
        return self._desk.run("update items set state = 'done' where id = ? and state = 'yes'", number) == 1

    def wait(self, number: int, seconds: float, step: float = 1.0) -> str:
        """The answer to an item, waited for. An item nobody answered in time expires."""
        until = time.monotonic() + seconds
        while time.monotonic() < until:
            state = (self.get(number) or {}).get("state", self.EXPIRED)
            if state != self.OPEN:
                return state
            time.sleep(step)
        self.answer(number, self.EXPIRED)
        return self.EXPIRED


class Runs:
    """The turns of the root's agent that automations started, and for the record what the apps had their own
    agents do: such a run is named "<app>:<agent>" and counts for nothing here."""

    def __init__(self, desk: Desk) -> None:
        self._desk = desk

    def start(self, automation: str, event: str, prompt: str) -> int:
        return self._desk.run("insert into runs (automation, event, prompt, started) values (?, ?, ?, ?)", automation, event, prompt, now())

    def finish(self, number: int, state: str, answer: str) -> None:
        self._desk.run("update runs set state = ?, answer = ?, ended = ? where id = ?", state, answer, now(), number)

    def running(self) -> int:
        return self._desk.rows("select count(*) as n from runs where state = 'running'")[0]["n"]

    def since(self, moment: str) -> int:
        """How many turns of the root's agent began since then."""
        return self._desk.rows("select count(*) as n from runs where started >= ? and automation not like '%:%' and state != 'skipped'", moment)[0]["n"]

    def skipped(self, automation: str, event: str, prompt: str, reason: str) -> None:
        """A start that did not happen, kept with the runs so the automation's history says why."""
        self._desk.run("insert into runs (automation, event, prompt, state, answer, started, ended) values (?, ?, ?, 'skipped', ?, ?, ?)",
                       automation, event, prompt, reason, now(), now())

    def of(self, automation: str, limit: int = 30) -> list[dict]:
        return self._desk.rows("select * from runs where automation = ? order by id desc limit ?", automation, limit)

    def noted(self, app: str, agent: str, order: str, prompt: str, state: str, answer: str) -> None:
        """A run an app ordered for one of its own agents, kept so the user sees what ran."""
        self._desk.run("insert into runs (automation, event, prompt, state, answer, started, ended) values (?, ?, ?, ?, ?, ?, ?)",
                       f"{app}:{agent or 'agent'}", order, prompt, state, answer, now(), now())

    def recent(self, limit: int = 30) -> list[dict]:
        return self._desk.rows("select * from runs order by id desc limit ?", limit)

    def abandon(self) -> None:
        """Runs a stopped server left behind."""
        self._desk.run("update runs set state = 'stopped', ended = ? where state = 'running'", now())
