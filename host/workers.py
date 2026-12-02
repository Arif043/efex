"""The commands apps keep running beside the host: an app that waits for something from outside names
one in its contract ("worker"). They start with the host and end with it, or with their app when it comes
into a running host or leaves it."""
from __future__ import annotations

import os
import subprocess
import threading

PATIENCE_SECONDS = 5


class Workers:
    def __init__(self, mounts: dict, start=subprocess.Popen, note=lambda *told: None) -> None:
        """note: (app, level, source, text), told what a worker prints and that it ended (host.py: note)."""
        self._mounts, self._start, self._running, self._note = mounts, start, {}, note  # prefix -> process

    def start(self, prefix: str, mount) -> None:
        """A worker that cannot start, or ends by itself, stops nothing: its app says what it misses."""
        if not mount.app.worker:
            return
        heard = {"stdin": subprocess.DEVNULL, "stdout": subprocess.PIPE, "stderr": subprocess.STDOUT, "text": True,
                 "env": {**os.environ, **mount.cli.env}}
        try:
            self._running[prefix] = self._start(mount.cli.command(list(mount.app.worker)), **heard)
        except OSError as error:
            return self._note(mount.name, "error", "worker", f"It could not be started: {error}")
        if getattr(self._running[prefix], "stdout", None):  # a process that prints: it is listened to until it ends
            threading.Thread(target=self._heard, args=(mount.name, self._running[prefix]), daemon=True).start()

    def _heard(self, name: str, process) -> None:
        """What the worker prints is kept line by line, and that it ended: by itself is worth a look."""
        for line in process.stdout:
            if line.strip():
                self._note(name, "info", "worker", line)
        code = process.wait(None)
        self._note(name, "info" if code in (0, -15) else "error", "worker", f"It ended (exit code {code}).")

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
