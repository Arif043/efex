"""Logging for the scripts of an app:

    from aioskit import log
    log.warning("The token of the Telegram account ends in three days.")

The levels are debug, info, warning and error. Under a host the entry goes to the record of the workspace, under
the name the app is mounted with: the host names a file ($AIOS_LOG) the entry is appended to, and collects it.
Without a host it is printed to standard error. source says where in the app it comes from; left out, it is the
module that logs. Logging never breaks the command that logs."""
from __future__ import annotations

import json
import os
import sys
from datetime import datetime

LEVELS = ("debug", "info", "warning", "error")
FILE = "AIOS_LOG"


def write(level: str, text: str, source: str = "") -> None:
    entry = {"time": datetime.now().isoformat(timespec="seconds"), "level": level if level in LEVELS else "info",
             "source": source, "text": str(text)}
    try:
        with open(os.environ[FILE], "a", encoding="utf-8") as spool:
            spool.write(json.dumps(entry) + "\n")  # one short line: appended whole, even beside another process
    except (KeyError, OSError):
        print(f"[{entry['level']}] {entry['text']}", file=sys.stderr)


def _caller() -> str:
    """The module that called one of the functions below, without its package."""
    name = sys._getframe(2).f_globals.get("__name__", "")
    return (sys.argv[0].rsplit("/", 1)[-1].removesuffix(".py") if name == "__main__" else name).rsplit(".", 1)[-1]


def debug(text: str, source: str = "") -> None:
    write("debug", text, source or _caller())


def info(text: str, source: str = "") -> None:
    write("info", text, source or _caller())


def warning(text: str, source: str = "") -> None:
    write("warning", text, source or _caller())


def error(text: str, source: str = "") -> None:
    write("error", text, source or _caller())
