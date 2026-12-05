"""A call of the workspace's agent: the dashboard rings like a phone, and the user takes it or not.

The agent calls when something cannot wait for the inbox. A call rings for a while; one nobody took is
missed. When the user wants no calls, or in the quiet hours, nothing rings."""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Callable

from desk import Desk, now
from window import Window, from_stored as window_of

RING_SECONDS = 40   # how long a call rings; an agent's shell allows about two minutes for a command
STALE_SECONDS = 20  # a call that still rings this long after its time was left behind by a caller that broke off


@dataclass(frozen=True)
class Hours:
    """When the agent may call: not at all, or at any time but the quiet hours."""
    on: bool = True
    quiet: Window = field(default_factory=Window)   # no times: no quiet hours

    def rings(self, moment: datetime) -> bool:
        return self.on and not (self.quiet.start and self.quiet.holds(moment))

    def stored(self) -> dict:
        return {"on": self.on, "quiet": self.quiet.stored()}

    def words(self) -> str:
        quiet = f", quiet {self.quiet.start}-{self.quiet.end}" if self.quiet.start else ""
        return f"calls ring{quiet}" if self.on else "calls do not ring"


def hours_of(entry: dict | None) -> Hours:
    entry = entry or {}
    return Hours(bool(entry.get("on", True)), window_of(entry.get("quiet")))


class Calls:
    RINGING, TAKEN, DECLINED, MISSED = "ringing", "taken", "declined", "missed"

    def __init__(self, desk: Desk) -> None:
        self._desk = desk

    def ring(self, reason: str, text: str) -> int:
        return self._desk.run("insert into calls (reason, text, created) values (?, ?, ?)", reason, text, now())

    def get(self, number: int) -> dict | None:
        return next(iter(self._desk.rows("select * from calls where id = ?", number)), None)

    def ringing(self) -> dict | None:
        """The call that rings now, the oldest first."""
        since = (datetime.now() - timedelta(seconds=RING_SECONDS + STALE_SECONDS)).isoformat(timespec="seconds")
        return next(iter(self._desk.rows("select * from calls where state = 'ringing' and created >= ? order by id limit 1", since)), None)

    def answer(self, number: int, state: str) -> bool:
        """False if the call does not ring any more."""
        return self._desk.run("update calls set state = ?, ended = ? where id = ? and state = 'ringing'", state, now(), number) == 1

    def wait(self, number: int, seconds: float = RING_SECONDS, step: float = 0.5, beat: Callable[[], None] = lambda: None, every: float = 10) -> str:
        """What became of the call. One nobody answered in time is missed. `beat` is called at once and every
        `every` seconds while it rings: a device that gets pushes sounds again."""
        until, next_beat = time.monotonic() + seconds, time.monotonic()
        while time.monotonic() < until:
            state = (self.get(number) or {}).get("state", self.MISSED)
            if state != self.RINGING:
                return state
            if time.monotonic() >= next_beat:
                beat()
                next_beat += every
            time.sleep(step)
        self.answer(number, self.MISSED)
        return (self.get(number) or {}).get("state", self.MISSED)  # taken in the last moment counts

    def recent(self, limit: int = 20) -> list[dict]:
        return self._desk.rows("select * from calls order by id desc limit ?", limit)

