"""What an app has to say to whoever runs it, on its way to the host.

An app never calls the host and imports nothing of it. When it comes into a host it is handed the name of a file
(lifecycle.onMounted takes it as {log}) and keeps it; from then on it appends an entry to that file whenever it
has something to say, one line of JSON:

    {"level": "warning", "source": "telegram", "text": "The token ends in three days."}

level is debug, info, warning or error. An app that was handed no file, because no host runs it, says the same on
standard error. The host takes what stands in the file after every command it called and at every look at the
app, also what a command wrote that somebody else started. One file per mounted app: whose entry it is, the host
knows and the app does not say.

An exception no script caught is written there too, by the host's own doing (caught/sitecustomize.py): for that
alone the processes it starts are given the file as $AIOS_LOG."""
from __future__ import annotations

import json
import os
import threading
from pathlib import Path

CAUGHT = Path(__file__).resolve().parent / "caught"  # on the path of every process of an app: notes what no script caught
LEVELS = ("debug", "info", "warning", "error")


class Spool:
    def __init__(self, file: Path) -> None:
        self._file, self._lock = file, threading.Lock()
        file.parent.mkdir(parents=True, exist_ok=True)  # there before the first script logs

    @property
    def file(self) -> Path:
        """Where the app appends its entries: handed to it when it comes into the host."""
        return self._file

    @property
    def env(self) -> dict:
        """What a process of the app is started with, so an exception nobody caught is noted."""
        path = os.pathsep.join(part for part in (str(CAUGHT), os.environ.get("PYTHONPATH", "")) if part)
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
