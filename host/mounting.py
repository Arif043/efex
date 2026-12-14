"""The apps of a running host follow what its starter names: one that is new is mounted, one that is gone or
works elsewhere now is taken out, without the host being started again. One whose skill was replaced by a new
version, so that its app.json is another file now, is mounted anew."""
from __future__ import annotations

import threading
from pathlib import Path
from typing import Callable

from .contract import HostError

BROKEN = (HostError, OSError, ValueError)  # an app that cannot be mounted: its contract, its folder


def _version(skill) -> tuple | None:
    """Which file app.json of the skill is: a new version, even with the same text, is a new file."""
    try:
        found = (Path(skill) / "app.json").stat()
    except (OSError, TypeError, ValueError):
        return None
    return found.st_ino, found.st_mtime_ns


class Mounting:
    def __init__(self, apps: Callable[[], dict], make: Callable, joined: Callable, left: Callable,
                 broken: Callable = lambda prefix, error: None) -> None:
        """apps: () -> {prefix: (skill folder, working directory[, markers])}, asked again at every settle.
        make: (prefix, entry) -> Mounted. joined, left: (prefix, mount), after an app came and when one goes."""
        self._apps, self._make, self._joined, self._left, self._broken = apps, make, joined, left, broken
        self._held, self._lock = {}, threading.Lock()

    def _taken_out(self, mounts: dict, wanted: dict) -> None:
        for prefix in [prefix for prefix in mounts if wanted.get(prefix) != self._held.get(prefix)]:
            self._left(prefix, mounts.pop(prefix))
            self._held.pop(prefix, None)

    def _put_in(self, mounts: dict, wanted: dict, strict: bool) -> None:
        for prefix in [prefix for prefix in wanted if prefix not in mounts]:
            try:
                mount = self._make(prefix, wanted[prefix][:-1])
            except BROKEN as error:
                if strict:
                    raise
                self._broken(prefix, error)
                continue  # the others are served; this one is tried again at the next settle
            mounts[prefix], self._held[prefix] = mount, wanted[prefix]
            self._joined(prefix, mount)

    def settle(self, mounts: dict, strict: bool = False) -> None:
        """Brings the mounts to what is named now. strict: an app that cannot be mounted is an error, as at the
        start of a host; otherwise it is left out."""
        with self._lock:
            wanted = {prefix.strip("/"): (*entry, _version(entry[0])) for prefix, entry in self._apps().items()}
            self._taken_out(mounts, wanted)
            self._put_in(mounts, wanted, strict)
