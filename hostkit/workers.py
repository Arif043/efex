"""The commands apps keep running beside the host: an app that waits for something from outside names
one in its contract ("worker"). They start with the host and end with it."""
from __future__ import annotations

import subprocess

PATIENCE_SECONDS = 5


class Workers:
    def __init__(self, mounts: dict, start=subprocess.Popen) -> None:
        self._mounts, self._start, self._running = mounts, start, []

    def started(self) -> "Workers":
        """A worker that cannot start, or ends by itself, stops nothing: its app says what it misses."""
        for mount in self._mounts.values():
            if mount.app.worker:
                quiet = {"stdin": subprocess.DEVNULL, "stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL}
                try:
                    self._running.append(self._start(mount.cli.command(list(mount.app.worker)), **quiet))
                except OSError:
                    pass
        return self

    def stop(self) -> None:
        for process in self._running:
            process.terminate()
        for process in self._running:
            try:
                process.wait(PATIENCE_SECONDS)
            except subprocess.TimeoutExpired:
                process.kill()
        self._running = []
