"""The record of a workspace: what the host saw of the apps that nobody would see otherwise. A command of an app
that broke, an event that was not taken, what a worker printed and that it ended, a run that began.

It is kept in the root's store (desk.py), newest last, and only so much of it: what is old falls out. What an
agent said in a run is not here: that stands with the runs."""
from __future__ import annotations

from desk import Desk, now

KEEP = 5000
LEVELS = ("info", "warning", "error")


class Record:
    def __init__(self, desk: Desk) -> None:
        self._desk = desk

    def add(self, app: str, level: str, source: str, text: str) -> None:
        self._desk.run("insert into log (time, app, level, source, text) values (?, ?, ?, ?, ?)",
                       now(), app, level if level in LEVELS else "info", source, text.strip())
        self._desk.run("delete from log where id <= (select max(id) from log) - ?", KEEP)

    def recent(self, limit: int = 300, app: str = "", level: str = "") -> list[dict]:
        """Newest first. app: of this app only. level: this level and what weighs more."""
        heavier = LEVELS[LEVELS.index(level):] if level in LEVELS else LEVELS
        marks = ", ".join("?" for _ in heavier)
        return self._desk.rows(f"select * from log where level in ({marks}) and (? = '' or app = ?) order by id desc limit ?",
                               *heavier, app, app, limit)
