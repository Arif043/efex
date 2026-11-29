"""When an automation is active: on which days of the week and between which times of the day.

    days  "mo-fr", "sa,so", "mo,mi,fr"   English or German short names; nothing means every day
    from, to  "08:00", "18:00"           nothing means the whole day; "22:00" to "06:00" runs over midnight
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime

from root import RootError

DAYS = {"mo": 0, "tu": 1, "di": 1, "we": 2, "mi": 2, "th": 3, "do": 3, "fr": 4, "sa": 5, "su": 6, "so": 6}
SHORT = ("mo", "tu", "we", "th", "fr", "sa", "su")
CLOCK = re.compile(r"([01]\d|2[0-3]):[0-5]\d")


def _day(word: str) -> int:
    if word.strip().lower()[:2] not in DAYS:
        raise RootError(f"'{word}' is no day of the week. Use {', '.join(SHORT)}")
    return DAYS[word.strip().lower()[:2]]


def days(text: str) -> tuple:
    """'mo-fr,su' as numbers from 0 (Monday) to 6. A range may run over the weekend: 'fr-mo'."""
    found = set()
    for part in filter(None, (text or "").split(",")):
        first, _, last = part.partition("-")
        start, end = _day(first), _day(last or first)
        found |= {(start + step) % 7 for step in range((end - start) % 7 + 1)}
    return tuple(sorted(found))


@dataclass(frozen=True)
class Window:
    days: tuple = ()   # empty: every day
    start: str = ""    # "HH:MM", empty with end: the whole day
    end: str = ""

    def __post_init__(self) -> None:
        if bool(self.start) != bool(self.end) or any(time and not CLOCK.fullmatch(time) for time in (self.start, self.end)):
            raise RootError("A time window needs both times as HH:MM, e.g. --from 08:00 --to 18:00")

    def holds(self, moment: datetime) -> bool:
        clock, day = moment.strftime("%H:%M"), moment.weekday()
        if not self.start:
            return not self.days or day in self.days
        if self.start <= self.end:
            return (not self.days or day in self.days) and self.start <= clock < self.end
        began_yesterday = clock < self.end  # over midnight: the night belongs to the day it began on
        return (not self.days or (day - began_yesterday) % 7 in self.days) and (clock >= self.start or began_yesterday)

    def stored(self) -> dict:
        return {"days": list(self.days), "from": self.start, "to": self.end}

    def words(self) -> str:
        named = ",".join(SHORT[day] for day in self.days)
        return " ".join(filter(None, (named, f"{self.start}-{self.end}" if self.start else ""))) or "always"


def from_stored(entry: dict | None) -> Window:
    entry = entry or {}
    return Window(tuple(entry.get("days", [])), entry.get("from", ""), entry.get("to", ""))
