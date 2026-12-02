"""The command that shows the record of the workspace, and what the page "Record" reads."""
from __future__ import annotations

from apps import described
from desk import Desk
from record import LEVELS, Record
from root import Root


def log(root: Root, args) -> None:
    entries = Record(Desk(root.folder)).recent(args.last, args.app or "", args.level or "")
    for entry in reversed(entries):
        times = f" ({entry['count']} times since {entry['first']})" if entry["count"] > 1 else ""
        print(f"{entry['time']} [{entry['level']}] {entry['app']} {entry['source']}: {entry['text']}{times}")
    if not entries:
        print("Nothing in the record.")


def view(root: Root) -> dict:
    """What the page shows: the newest entries, and what the apps are called."""
    return {"entries": Record(Desk(root.folder)).recent(), "apps": {app["name"]: app["title"] for app in described(root)}}


def _log_options(p) -> None:
    p.add_argument("--last", type=int, default=50, help="how many entries (default 50)")
    p.add_argument("--app", help="of this app only")
    p.add_argument("--level", choices=LEVELS, help="this level and what weighs more, e.g. warning: warnings and errors")


GUIDE = {"log": ("the record: what the apps logged and what the host saw of them, e.g. a command that broke or a worker that ended",
                 "log --level error", log)}
OPTIONS = {"log": _log_options}
