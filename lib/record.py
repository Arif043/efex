"""The record of a workspace: what the apps and the workspace logged, and what the host saw of the apps that nobody
would see otherwise. A command of an app that broke, an event that was not taken, what a worker printed and that
it ended, a run that began.

It is kept in the root's store (desk.py) and only so much of it: what is old falls out. An entry that comes again
within an hour is no new entry: the one there counts it and takes its time, so a fault that repeats every minute
is one line and not sixty. What an agent said in a run is not here: that stands with the runs."""
from __future__ import annotations

from datetime import datetime, timedelta

from desk import Desk, now

KEEP = 5000
AGAIN = timedelta(hours=1)
LEVELS = ("debug", "info", "warning", "error")
SAME = "app = ? and level = ? and source = ? and text = ?"
GATHER = """
alter table log add column count integer not null default 1;
alter table log add column first text not null default '';
update log set first = (select min(time) from log o where o.app = log.app and o.level = log.level and o.source = log.source and o.text = log.text),
    count = (select count(*) from log o where o.app = log.app and o.level = log.level and o.source = log.source and o.text = log.text);
delete from log where id not in (select max(id) from log group by app, level, source, text);
"""


class Record:
    def __init__(self, desk: Desk) -> None:
        self._desk = desk
        if not any(column["name"] == "count" for column in desk.rows("pragma table_info(log)")):
            self._gather()

    def _gather(self) -> None:
        """A record of before entries were counted: what repeats in it becomes one entry each."""
        with self._desk.db() as conn:
            conn.executescript(GATHER)

    def add(self, app: str, level: str, source: str, text: str) -> None:
        told = (app, level if level in LEVELS else "info", source, text.strip())
        since = (datetime.now() - AGAIN).isoformat(timespec="seconds")
        if not self._desk.run(f"update log set count = count + 1, time = ? where id = (select max(id) from log where {SAME} and time >= ?)",
                              now(), *told, since):
            self._desk.run("insert into log (time, first, app, level, source, text) values (?, ?, ?, ?, ?, ?)", now(), now(), *told)
        self._desk.run("delete from log where id <= (select max(id) from log) - ?", KEEP)

    def faults(self, hours: int = 24) -> list[dict]:
        """The apps something broke in within the last hours, with how many different faults: {"app", "count"}."""
        since = (datetime.now() - timedelta(hours=hours)).isoformat(timespec="seconds")
        return self._desk.rows("select app, count(*) as count from log where level = 'error' and time >= ? group by app order by count desc", since)

    def recent(self, limit: int = 300, app: str = "", level: str = "") -> list[dict]:
        """Newest first. app: of this app only. level: this level and what weighs more."""
        heavier = LEVELS[LEVELS.index(level):] if level in LEVELS else LEVELS
        marks = ", ".join("?" for _ in heavier)
        return self._desk.rows(f"select * from log where level in ({marks}) and (? = '' or app = ?) order by time desc, id desc limit ?",
                               *heavier, app, app, limit)
