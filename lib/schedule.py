"""When an automation starts by the clock: a cron expression of five fields, read in the time of this computer.

    minute hour day-of-month month day-of-week      0 9 * * 1-5   at 9:00 from Monday to Friday

A field is *, a number, a range a-b, a step */n or a-b/n, or several of these with commas. Days of the week are
numbers, Sunday is 0. With a day of the month and a day of the week both given, either one is enough, as in cron.

The clock (Clock) keeps for every automation up to which minute it has looked. A time that passed while nobody
looked, because aios was not running or the computer slept, is made up for once: only the last one missed in
the past seven days starts, and how many came before it is said with it."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta

from desk import Desk
from root import RootError

ON = "schedule"  # what a run that the clock started has in place of an event
MANUAL = "manual"  # and one that a person started by hand
GRACE = timedelta(minutes=5)  # how long after its time a start still counts as on time
LEAST = 5  # minutes between two starts, at the very least
BACK = timedelta(days=7)  # how far back a missed start is still made up for
FIELDS = (("minute", 0, 59), ("hour", 0, 23), ("day of the month", 1, 31), ("month", 1, 12), ("day of the week", 0, 6))
DAY, WEEKDAY = 2, 4  # the two fields of which either one is enough


def _part(part: str, low: int, high: int) -> set:
    """One piece of a field: *, 5, 1-5, */15 or 8-18/2."""
    span, _, step = part.partition("/")
    first, _, last = (f"{low}-{high}" if span == "*" else span).partition("-")
    start, end, stride = int(first), int(last or (high if step else first)), int(step or 1)
    if not low <= start <= end <= high or stride < 1:
        raise ValueError(part)
    return set(range(start, end + 1, stride))


def _field(text: str, name: str, low: int, high: int) -> frozenset:
    try:
        return frozenset(value for part in text.split(",") for value in _part(part, low, high))
    except ValueError:
        raise RootError(f"'{text}' is no {name}: use *, a number from {low} to {high}, a range like 1-5 or a step like */15") from None


def _apart(minutes: frozenset) -> bool:
    """Whether two starts of an hour, and the last of one and the first of the next, lie far enough apart."""
    found = sorted(minutes)
    return len(found) == 1 or all(later - earlier >= LEAST for earlier, later in zip(found, [*found[1:], found[0] + 60]))


@dataclass(frozen=True)
class Cron:
    text: str
    sets: tuple = field(init=False, compare=False, repr=False)
    open: tuple = field(init=False, compare=False, repr=False)  # which fields are "*"

    def __post_init__(self) -> None:
        parts = self.text.split()
        if len(parts) != len(FIELDS):
            raise RootError(f"'{self.text}' is no schedule: five fields, minute hour day month weekday, e.g. \"0 9 * * 1-5\"")
        object.__setattr__(self, "text", " ".join(parts))
        object.__setattr__(self, "open", tuple(part == "*" for part in parts))
        object.__setattr__(self, "sets", tuple(_field(part, *about) for part, about in zip(parts, FIELDS)))
        if not _apart(self.sets[0]):
            raise RootError(f"A schedule starts every {LEAST} minutes at the most often")

    def _on_day(self, moment: datetime) -> bool:
        day, weekday = moment.day in self.sets[DAY], (moment.weekday() + 1) % 7 in self.sets[WEEKDAY]
        if self.open[DAY] or self.open[WEEKDAY]:
            return day and weekday  # the one that is not given holds every day
        return day or weekday

    def holds(self, moment: datetime) -> bool:
        minute, hour, _, month, _ = self.sets
        return moment.minute in minute and moment.hour in hour and moment.month in month and self._on_day(moment)


def crons(texts) -> tuple:
    """The expressions as given, each checked, none twice."""
    return tuple(dict.fromkeys(Cron(text).text for text in texts if text.strip()))


class Clock:
    """Which scheduled automations are due. Asked every few seconds; how far it looked is kept at once."""
    def __init__(self, desk: Desk) -> None:
        self._desk = desk

    def _seen(self, name: str) -> datetime | None:
        found = self._desk.rows("select last from schedules where name = ?", name)
        return datetime.fromisoformat(found[0]["last"]) if found else None

    def _keep(self, name: str, moment: datetime) -> None:
        self._desk.run("insert into schedules (name, last) values (?, ?) on conflict (name) do update set last = excluded.last",
                       name, moment.isoformat(timespec="seconds"))

    def forget(self, name: str) -> None:
        """An automation that is new or gone: nothing of its past is made up for."""
        self._desk.run("delete from schedules where name = ?", name)

    def _passed(self, automation, seen: datetime, now: datetime) -> list:
        """The minutes since the last look at which the automation starts, oldest first."""
        rules = [Cron(text) for text in automation.cron]
        minutes = int((now - max(seen, now - BACK)).total_seconds() // 60)
        moments = (now - timedelta(minutes=back) for back in range(minutes - 1, -1, -1))
        return [moment for moment in moments if any(rule.holds(moment) for rule in rules)]

    def due(self, automations, now: datetime | None = None) -> list:
        """(automation, moment, missed) for every one that starts now: the moment it starts for, and how many
        earlier ones passed unseen. One that is paused starts nothing and has nothing to make up for later."""
        now, found = (now or datetime.now()).replace(second=0, microsecond=0), []
        for automation in (auto for auto in automations if auto.cron):
            seen = self._seen(automation.name)
            passed = self._passed(automation, seen, now) if seen and seen < now and not automation.paused else []
            if seen is None or seen < now:
                self._keep(automation.name, now)  # a new one counts from when it was first seen
            if passed:
                found.append((automation, passed[-1], len(passed) - 1))
        return found
