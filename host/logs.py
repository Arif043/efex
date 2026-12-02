"""What the scripts of an app log (sdk/aioskit/log.py) on its way to the host.

A script never calls the host. The host gives every process it starts for an app, its commands, its worker and
its agents, the name of a file to append entries to, and takes what stands there after every command and at
every look at the app. One file per mounted app: whose entry it is, the host knows and the app does not say."""
from __future__ import annotations

import json
import os
import threading
from pathlib import Path

SDK = Path(__file__).resolve().parent.parent / "sdk"
LEVELS = ("debug", "info", "warning", "error")


class Spool:
    def __init__(self, file: Path) -> None:
        self._file, self._lock = file, threading.Lock()
        file.parent.mkdir(parents=True, exist_ok=True)  # there before the first script logs

    @property
    def env(self) -> dict:
        """What a process of the app needs to log: where to, and where the log function is found."""
        path = os.pathsep.join(part for part in (str(SDK), os.environ.get("PYTHONPATH", "")) if part)
        return {"AIOS_LOG": str(self._file), "PYTHONPATH": path}

    def taken(self) -> list[dict]:
        """The entries logged since the last look, oldest first. A line that is no entry is left out."""
        reading = self._file.with_suffix(".reading")
        try:
            with self._lock:  # one look at a time: a second one finds what came since
                return self._read(reading)
        except OSError:
            return []

    def _read(self, reading: Path) -> list[dict]:
        self._file.replace(reading)  # what is logged from now on begins a new file
        lines = reading.read_text(encoding="utf-8").splitlines()
        reading.unlink()
        return [entry for entry in map(_entry, lines) if entry]


def _entry(line: str) -> dict | None:
    try:
        raw = json.loads(line)
        return {"level": raw["level"] if raw["level"] in LEVELS else "info", "source": str(raw.get("source") or "log"), "text": str(raw["text"])}
    except (ValueError, KeyError, TypeError):
        return None
