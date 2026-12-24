"""The commands apps keep running beside the host: an app that waits for something from outside names
one in its contract ("worker"). They start with the host and end with it, or with their app when it comes
into a running host or leaves it."""
from __future__ import annotations

import os
import subprocess
import threading
import time

PATIENCE_SECONDS = 5
PAUSE_SECONDS = 0.5  # lines of standard error that come closer together than this are one entry, e.g. a traceback
RECORDED = "EFEX_STDERR"  # tells the worker its standard error is kept, so an exception is not logged twice


class Gathered:
    """Lines that belong together, handed on as one text once nothing more came for a moment."""
    def __init__(self, told, pause: float = PAUSE_SECONDS) -> None:
        self._told, self._pause, self._lines, self._timer, self._lock = told, pause, [], None, threading.Lock()

    def add(self, line: str) -> None:
        with self._lock:
            self._lines.append(line)
            if self._timer:
                self._timer.cancel()
            self._timer = threading.Timer(self._pause, self.flush)
            self._timer.daemon = True
            self._timer.start()

    def flush(self) -> None:
        with self._lock:
            text, self._lines = "".join(self._lines).strip(), []
        if text:
            self._told(text)


class Workers:
    def __init__(self, mounts: dict, start=subprocess.Popen, note=lambda *told: None) -> None:
        """note: (app, level, source, text), told what a worker prints and that it ended (host.py: note)."""
        self._mounts, self._start, self._running, self._note = mounts, start, {}, note  # prefix -> process
        self._began: dict[str, float] = {}  # prefix -> when its worker was started, in seconds since 1970

    def start(self, prefix: str, mount) -> None:
        """A worker that cannot start, or ends by itself, stops nothing: its app says what it misses."""
        if not mount.app.worker:
            return
        heard = {"stdin": subprocess.DEVNULL, "stdout": subprocess.PIPE, "stderr": subprocess.PIPE, "text": True,
                 "env": {**os.environ, **mount.cli.environment(), RECORDED: "1"}}
        try:
            self._running[prefix] = self._start(mount.cli.command(list(mount.app.worker)), **heard)
        except OSError as error:
            return self._note(mount.name, "error", "worker", f"It could not be started: {error}")
        self._began[prefix] = time.time()
        if getattr(self._running[prefix], "stdout", None):  # a process that prints: it is listened to until it ends
            threading.Thread(target=self._heard, args=(mount.name, self._running[prefix]), daemon=True).start()
            threading.Thread(target=self._faults, args=(mount.name, self._running[prefix].stderr), daemon=True).start()

    def _heard(self, name: str, process) -> None:
        """What the worker prints is kept line by line, and that it ended: by itself is worth a look."""
        for line in process.stdout:
            if line.strip():
                self._note(name, "info", "worker", line)
        code = process.wait(None)
        self._note(name, "info" if code in (0, -15) else "error", "worker", f"It ended (exit code {code}).")

    def _faults(self, name: str, stream) -> None:
        """What the worker writes to standard error is an error, lines that come together as one entry."""
        faults = Gathered(lambda text: self._note(name, "error", "worker", text))
        for line in stream or []:
            faults.add(line)
        faults.flush()

    def started(self) -> "Workers":
        for prefix, mount in list(self._mounts.items()):
            self.start(prefix, mount)
        return self

    def listed(self) -> dict:
        """The workers that were started, by the prefix of their app: {"pid", "began", "code"}. code: None while it
        runs, else what it ended with. One that was ended on purpose, or never started, is not listed."""
        return {prefix: {"pid": getattr(process, "pid", None), "began": self._began.get(prefix, 0.0),
                         "code": getattr(process, "poll", lambda: None)()}
                for prefix, process in list(self._running.items())}

    def restart(self, prefix: str, mount) -> None:
        """The worker of one app anew: the one that runs is ended first."""
        self.end(prefix)
        self.start(prefix, mount)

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
        self._began.pop(prefix, None)
        self._ended([self._running.pop(prefix)] if prefix in self._running else [])

    def stop(self) -> None:
        self._ended(list(self._running.values()))
        self._running, self._began = {}, {}
