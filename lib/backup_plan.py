"""Backups by themselves: at a time of the day, every day or every week, and a second copy of each in a folder
elsewhere, e.g. on another disk. Kept in efex.json as the setting "backups": {every, at, keep, to}.

    every  "off", "day" or "week" (Sunday); a time that passed while efex was not running is made up for once
    at     "03:00"
    keep   how many of the backups made by themselves stay; one a person made is never removed by itself, and neither
           is the newest in which everything was saved
    to     a folder that is there: every backup is copied into <to>/efex-<name of the workspace's folder>-<mark of its place>/. It is never made,
           because the place of a disk that is not plugged in would then be a folder of this computer

What went wrong is put into the inbox, once until it is seen, and into the record."""
from __future__ import annotations

import contextlib
import hashlib
import json
import os
import shutil
import threading
from dataclasses import asdict, dataclass
from pathlib import Path

import backup_commands
import backups
from backups import FAILED, Backups
from desk import Desk, Inbox
from plan import at_times
from record import Record
from root import Root, RootError
from schedule import Clock

SETTING = "backups"
EVERY = ("off", "day", "week")
SUNDAY = 6  # days are counted from Monday
MOST = 365
SOURCE = "backup"  # what the notices in the inbox and the entries in the record come from
MARK = "efex-"  # what the folder of a workspace in the other place begins with


@dataclass(frozen=True)
class Plan:
    every: str = "off"
    at: str = "03:00"
    keep: int = 14
    to: str = ""

    # What the clock (schedule.py) asks of whatever it starts. No automation can have this name.
    name = "efex:backup"
    paused = False

    @property
    def cron(self) -> tuple:
        return () if self.every == "off" else tuple(at_times([self.at], (SUNDAY,) if self.every == "week" else ()))

    def checked(self, root: Root, before: Plan | None = None) -> Plan:
        """before: what stood there. A folder that stays is not looked at again: its disk may be away just now."""
        if self.every not in EVERY:
            raise RootError(f"Backups are made: {', '.join(EVERY)}")
        at_times([self.at])
        if not 1 <= self.keep <= MOST:
            raise RootError(f"From 1 to {MOST} backups can be kept")
        if self.to and not (before and self.to == before.to):
            place = Path(self.to)
            if not place.is_absolute() or not place.is_dir():
                raise RootError(f"{self.to} is no folder of this computer. Name one that is there, from the top down; a disk has to be plugged in.")
            if place.resolve() == root.folder.resolve() or root.folder.resolve() in place.resolve().parents:
                raise RootError(f"{self.to} lies in the workspace itself. Name a folder elsewhere, best on another disk.")
        return self


def plan_of(root: Root) -> Plan:
    kept = root.setting(SETTING)
    return Plan(**{key: kept[key] for key in asdict(Plan()) if key in kept})


def place_of(root: Root, plan: Plan) -> Path | None:
    """The folder of this workspace in the other place. It carries a mark of where the workspace lies: two that are
    called alike would otherwise clear each other's copies away."""
    at = root.folder.resolve()
    return Path(plan.to) / f"{MARK}{at.name}-{hashlib.sha256(str(at).encode()).hexdigest()[:6]}" if plan.to else None


def _sizes(folder: Path) -> dict:
    """Without the "._" files: macOS writes one beside each file on a disk that cannot keep its attributes, e.g. exFAT."""
    return {str(file.relative_to(folder)): file.stat().st_size for file in folder.rglob("*")
            if not file.name.startswith("._") and file.is_file() and not file.is_symlink()}


def _copied(source: Path, place: Path) -> None:
    """One backup into the other place: under a hidden name first, and in place when every file is there."""
    held = place / f".{source.name}"
    backups.cleared(held)  # of a copy that was cut short
    try:
        shutil.copytree(source, held, symlinks=True)
        if _sizes(held) != _sizes(source):
            raise OSError("the copy is not the same as the backup")
        os.replace(held, place / source.name)
    except (OSError, shutil.Error) as error:
        with contextlib.suppress(OSError):  # the disk may be gone by now: what went wrong first is what is told
            backups.cleared(held)
        raise OSError(str(error)[:backup_commands.MAX_ERROR]) from None


def missing(root: Root, plan: Plan) -> list[str]:
    """The backups that are not in the other place, the newest first."""
    there = place_of(root, plan)
    return [made["id"] for made in backup_commands.store(root).all() if not (there / made["id"] / backups.FILE).is_file()] if there else []


def carried(root: Root, plan: Plan) -> int:
    """Copies every backup that is missing there, so one made while the disk was away follows later. How many."""
    there = place_of(root, plan)
    if there is None:
        return 0
    if not Path(plan.to).is_dir():
        raise OSError(f"{plan.to} is not there. Is the disk plugged in?")
    there.mkdir(mode=0o700, exist_ok=True)
    left = missing(root, plan)
    for name in left:
        _copied(backup_commands.store(root).path(name), there)
    return len(left)


def whole(made: dict) -> bool:
    """Nothing in it failed."""
    return all(part["state"] != FAILED for part in (made["workspace"], *made["apps"]))


def thinned(store: Backups, keep: int) -> list[str]:
    """Removes the old ones among those made by themselves. The newest that is whole stays however old it is."""
    own = [made for made in store.all() if made["auto"]]
    safe = next((made["id"] for made in own if whole(made)), "")
    gone = [made["id"] for made in own[keep:] if made["id"] != safe]
    for name in gone:
        store.remove(name)
    return gone


class Keeper:
    """Makes the backups while the host runs. look() is asked every few seconds and returns at once: a backup may
    take minutes, so it is made beside, and never two at a time."""
    def __init__(self, root: Root, desk: Desk, told=lambda: None) -> None:
        self._root, self._told, self._clock, self._inbox, self._record = root, told, Clock(desk), Inbox(desk), Record(desk)
        self._at_work = threading.Lock()

    def look(self, now=None) -> threading.Thread | None:
        if self._at_work.locked() or not self._clock.due([plan_of(self._root)], now):
            return None
        self._at_work.acquire()
        work = threading.Thread(target=self._work, daemon=True)
        work.start()
        return work

    def _work(self) -> None:
        try:
            self.make()
        finally:
            self._at_work.release()

    def make(self) -> None:
        """One backup, its copy elsewhere, and room made for the next. Each step is told of apart: a disk that is
        away says nothing about the backup here."""
        plan = plan_of(self._root)
        try:
            made = backup_commands.make(self._root, auto=True)
            failed = [f"{part.get('title') or 'The workspace'}: {part['error']}" for part in (made["workspace"], *made["apps"]) if part["state"] == FAILED]
            self._said("The backup is not complete", "\n".join(failed))
        except Exception as error:  # noqa: BLE001  whatever it was, a person has to hear of it
            self._said("The backup was not made", str(error) or type(error).__name__)
        try:
            carried(self._root, plan)
            self._said("The backup was not copied to the other place", "")
        except Exception as error:  # noqa: BLE001
            self._said("The backup was not copied to the other place", str(error) or type(error).__name__)
        try:
            thinned(backup_commands.store(self._root), plan.keep)
            there = place_of(self._root, plan)
            if there and there.is_dir():
                thinned(Backups(there), plan.keep)
        except (OSError, RootError) as error:
            self._said("Old backups were not removed", str(error))
        self._told()

    def _said(self, title: str, what: str) -> None:
        """Nothing for what went well. A fault that is still open in the inbox is not put there again."""
        if not what:
            return
        self._record.add("efex", "error", SOURCE, f"{title}: {what}")
        if not any(item["source"] == SOURCE and item["title"] == title for item in self._inbox.open()):
            self._inbox.add("notice", SOURCE, title, what, {"name": title})


def view(root: Root) -> dict:
    """What the page of the backups shows of it."""
    plan = plan_of(root)
    there = place_of(root, plan)
    return {**asdict(plan), "folder": str(there or ""), "reached": bool(plan.to) and Path(plan.to).is_dir(), "missing": len(missing(root, plan))}


def _changed(before: Plan, args) -> Plan:
    given = {key: getattr(args, key) for key in asdict(before)}
    return Plan(**{key: value if given[key] is None else given[key] for key, value in asdict(before).items()})


def backup_plan(root: Root, args) -> None:
    """Shows when backups are made by themselves; with an option, changes it."""
    before = plan_of(root)
    plan = _changed(before, args)
    if plan.to:
        plan = Plan(**{**asdict(plan), "to": str(Path(plan.to).expanduser())})
    if plan != before:
        plan.checked(root, before)
        root.keep(SETTING, asdict(plan))
        if plan.cron != before.cron:
            Clock(Desk(root.folder)).forget(Plan.name)  # what the old times missed is not made up for
    if args.json:
        return print(json.dumps(view(root), ensure_ascii=False))
    if plan.every == "off":
        print("No backup is made by itself. Switch it on: backup-plan --every day --at 03:00")
    else:
        print(f"A backup is made every {'Sunday' if plan.every == 'week' else 'day'} at {plan.at} while efex runs; the last {plan.keep} made by themselves are kept.")
    print(f"Each is copied to {place_of(root, plan)}" if plan.to else "They lie in the workspace itself. A second place, best on another disk: backup-plan --to <folder>")


def _options(p) -> None:
    p.add_argument("--every", choices=EVERY, help="off, every day, or every week on Sunday")
    p.add_argument("--at", help="time of the day, HH:MM")
    p.add_argument("--keep", type=int, help="how many of the backups made by themselves are kept")
    p.add_argument("--to", help='a folder outside the workspace that gets a copy of every backup; "" for none')
    p.add_argument("--json", action="store_true", help="say it as JSON, for a page")


GUIDE = {"backup-plan": ("when backups are made by themselves, how many are kept, and the folder elsewhere that gets a copy of each",
                         "backup-plan --every day --at 03:00 --to /Volumes/Safe", backup_plan)}
OPTIONS = {"backup-plan": _options}
