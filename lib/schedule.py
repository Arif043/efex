"""When an automation starts by the clock instead of by an event of an app:

    times  ("08:00", "13:00")   at these times of the day
    every  30                   or every so many minutes

On which days, and for "every" between which times of the day, says the automation's window (window.py).
A time that passed while nobody looked, because aios was not running, is not made up for: like cron. When each
schedule last started is kept in the root's store, so a new start of aios starts nothing a second time."""
from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime, timedelta

from desk import Desk
from root import RootError
from window import CLOCK

ON = "schedule"  # what such an automation has in place of the event it is started by
GRACE = timedelta(minutes=5)  # how long after its time a start still counts as on time
LEAST = 5  # minutes between two starts, at the very least
EVERY = re.compile(r"(\d+)\s*(m|min|h)?")


@dataclass(frozen=True)
class Schedule:
    times: tuple = ()
    every: int = 0  # minutes

    def __post_init__(self) -> None:
        if bool(self.times) == bool(self.every) or any(not CLOCK.fullmatch(time) for time in self.times):
            raise RootError('A schedule is times of the day as HH:MM, e.g. --at "08:00,13:00", or a distance, e.g. --every 30m')
        if self.every and not LEAST <= self.every <= 24 * 60:
            raise RootError(f"A schedule starts every {LEAST} minutes at the most often, and once a day at the least")

    def slot(self, last: datetime | None, now: datetime) -> datetime | None:
        """The moment that is due now, or None. last: when it last started."""
        if self.every:
            return now if last and now >= last + timedelta(minutes=self.every) else None
        today = (now.replace(hour=int(time[:2]), minute=int(time[3:]), second=0, microsecond=0) for time in sorted(self.times))
        return next((slot for slot in today if slot <= now < slot + GRACE and (not last or last < slot)), None)

    def stored(self) -> dict:
        return {"times": list(self.times), "every": self.every}

    def words(self) -> str:
        return f"every {self.every} min" if self.every else "at " + ", ".join(self.times)


def from_stored(entry: dict | None) -> Schedule | None:
    return Schedule(tuple(entry.get("times") or ()), int(entry.get("every") or 0)) if entry else None


def parsed(at: str, every: str) -> Schedule | None:
    """What the command line was given: --at "08:00,13:00" or --every 30m / 2h. Neither: no schedule."""
    found = EVERY.fullmatch((every or "").strip().lower())
    if every and not found:
        raise RootError(f"'{every}' is no distance. Use minutes or hours, e.g. 30m or 2h")
    minutes = int(found[1]) * (60 if found[2] == "h" else 1) if every else 0
    times = tuple(sorted({time.strip() for time in (at or "").split(",") if time.strip()}))
    return Schedule(times, minutes) if times or minutes else None


class Clock:
    """Which scheduled automations are due. Asked every few seconds; each start is kept at once."""
    def __init__(self, desk: Desk) -> None:
        self._desk = desk

    def _last(self, name: str) -> datetime | None:
        found = self._desk.rows("select last from schedules where name = ?", name)
        return datetime.fromisoformat(found[0]["last"]) if found else None

    def _keep(self, name: str, moment: datetime) -> None:
        self._desk.run("insert into schedules (name, last) values (?, ?) on conflict (name) do update set last = excluded.last",
                       name, moment.isoformat(timespec="seconds"))

    def due(self, automations, now: datetime | None = None) -> list:
        """(automation, moment) for every one that starts now."""
        now, found = now or datetime.now(), []
        for automation in (auto for auto in automations if auto.at):
            last = self._last(automation.name)
            if automation.at.every and last is None:
                self._keep(automation.name, now)  # the distance counts from when it was first seen
            slot = automation.at.slot(last, now) if automation.active.holds(now) else None
            if slot:
                self._keep(automation.name, slot)
                found.append((automation, slot))
        return found
