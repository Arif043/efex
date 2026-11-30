"""The commands apps keep running beside the host: an app that waits for something from outside names
one in its contract ("worker"). They start with the host and end with it, or with their app when it comes
into a running host or leaves it."""
from __future__ import annotations

import subprocess

PATIENCE_SECONDS = 5


class Workers:
    def __init__(self, mounts: dict, start=subprocess.Popen) -> None:
        self._mounts, self._start, self._running = mounts, start, {}  # prefix -> process

    def start(self, prefix: str, mount) -> None:
        """A worker that cannot start, or ends by itself, stops nothing: its app says what it misses."""
        if not mount.app.worker:
            return
        quiet = {"stdin": subprocess.DEVNULL, "stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL}
        try:
            self._running[prefix] = self._start(mount.cli.command(list(mount.app.worker)), **quiet)
        except OSError:
            pass

    def started(self) -> "Workers":
        for prefix, mount in list(self._mounts.items()):
            self.start(prefix, mount)
        return self

    def _ended(self, processes: list) -> None:
        for process in processes:
            process.terminate()
        for process in processes:
            try:
                process.wait(PATIENCE_SECONDS)
            except subprocess.TimeoutExpired:
                process.kill()

    def end(self, prefix: str) -> None:
        """The worker of one app, when that app leaves the host."""
        self._ended([self._running.pop(prefix)] if prefix in self._running else [])

    def stop(self) -> None:
        self._ended(list(self._running.values()))
        self._running = {}
