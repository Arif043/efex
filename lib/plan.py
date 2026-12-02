"""The plain ways to say a schedule, turned into cron expressions (schedule.py):

    times of the day   "08:00,13:00" on some days     one expression for each time
    a distance         every 30 minutes, every 2 hours, on some days and between two times of the day

A distance that cron cannot say, like 45 minutes, becomes the next shorter one it can: 30 minutes. Automations
kept in the old way, with "at": {times, every} and a window, are read through here too."""
from __future__ import annotations

import re

from root import RootError
from window import CLOCK, Window

EVERY = re.compile(r"(\d+)\s*(m|min|h)?")
MINUTES = (30, 20, 15, 12, 10, 6, 5)  # the distances below an hour that divide it
HOURS = (24, 12, 8, 6, 4, 3, 2, 1)   # and those that divide a day


def _weekdays(days: tuple) -> str:
    """Days counted from Monday as 0, as cron counts them: Sunday is 0."""
    return ",".join(str((day + 1) % 7) for day in days) or "*"


def at_times(times, days: tuple = ()) -> list[str]:
    """"08:00" and "13:00" as one expression each."""
    found = sorted({time.strip() for time in times if time.strip()})
    if any(not CLOCK.fullmatch(time) for time in found):
        raise RootError('Times of the day are written HH:MM, e.g. --at "08:00,13:00"')
    return [f"{int(time[3:])} {int(time[:2])} * * {_weekdays(days)}" for time in found]


def _hours(window: Window) -> list[str]:
    """The hours of the day the window is open in, as ranges; none for the whole day."""
    if not window.start:
        return []
    first, last = int(window.start[:2]), int(window.end[:2]) - (window.end[3:] == "00")
    if window.start <= window.end:
        return [f"{first}-{max(first, last)}"]
    return [f"{first}-23", *([f"0-{last}"] if last >= 0 else [])]  # over midnight


def spaced(minutes: int, window: Window = Window()) -> str:
    """Every so many minutes, within the window."""
    hours, days = _hours(window), _weekdays(window.days)
    if minutes < 60:
        step = next((size for size in MINUTES if size <= minutes), MINUTES[-1])
        return f"*/{step} {','.join(hours) or '*'} * * {days}"
    step = next(size for size in HOURS if size <= minutes // 60)
    stepped = [f"{span}/{step}" if step > 1 else span for span in (hours or ["*"])]
    return f"0 {','.join(stepped)} * * {days}"


def distance(text: str) -> int:
    """'30m' or '2h' in minutes."""
    found = EVERY.fullmatch((text or "").strip().lower())
    if not found or not int(found[1]):
        raise RootError(f"'{text}' is no distance. Use minutes or hours, e.g. 30m or 2h")
    return int(found[1]) * (60 if found[2] == "h" else 1)


def from_old(at: dict | None, window: Window) -> tuple:
    """What an automation kept before cron started by: {"times": [...], "every": minutes}, with its window."""
    if not at:
        return ()
    return tuple(at_times(at.get("times") or (), window.days)) if at.get("times") else (spaced(int(at.get("every") or 60), window),)
