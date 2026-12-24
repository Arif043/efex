"""The commands apps keep running beside the host: an app that waits for something from outside names
them in its contract ("workers"), each by a name. They start with the host and end with it, or with their app
when it comes into a running host or leaves it."""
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


def source(name: str) -> str:
    """Where a note about a worker comes from: what it is, and the name its app gives it."""
    return f"worker {name}"


class Workers:
    def __init__(self, mounts: dict, start=subprocess.Popen, note=lambda *told: None) -> None:
        """note: (app, level, source, text), told what a worker prints and that it ended (host.py: note)."""
        self._mounts, self._start, self._note = mounts, start, note
        self._running: dict[tuple[str, str], object] = {}  # (prefix of the app, name of the worker) -> process
        self._began: dict[tuple[str, str], float] = {}     # the same -> when it was started, in seconds since 1970

    def start(self, prefix: str, mount, name: str | None = None) -> None:
        """The workers of one app, or the one that is named. A worker that cannot start, or ends by itself, stops
        nothing: its app says what it misses. One that runs already is left as it is."""
        for one, command in mount.app.workers.items():
            if name in (None, one) and (prefix, one) not in self._running:
                self._started(prefix, mount, one, command)

    def _started(self, prefix: str, mount, name: str, command: tuple) -> None:
        heard = {"stdin": subprocess.DEVNULL, "stdout": subprocess.PIPE, "stderr": subprocess.PIPE, "text": True,
                 "env": {**os.environ, **mount.cli.environment(), RECORDED: "1"}}
        try:
            process = self._start(mount.cli.command(list(command)), **heard)
        except OSError as error:
            return self._note(mount.name, "error", source(name), f"It could not be started: {error}")
        self._running[(prefix, name)], self._began[(prefix, name)] = process, time.time()
        if getattr(process, "stdout", None):  # a process that prints: it is listened to until it ends
            threading.Thread(target=self._heard, args=(mount.name, source(name), process), daemon=True).start()
            threading.Thread(target=self._faults, args=(mount.name, source(name), process.stderr), daemon=True).start()

    def _heard(self, app: str, said_by: str, process) -> None:
        """What the worker prints is kept line by line, and that it ended: by itself is worth a look."""
        for line in process.stdout:
            if line.strip():
                self._note(app, "info", said_by, line)
        code = process.wait(None)
        self._note(app, "info" if code in (0, -15) else "error", said_by, f"It ended (exit code {code}).")

    def _faults(self, app: str, said_by: str, stream) -> None:
        """What the worker writes to standard error is an error, lines that come together as one entry."""
        faults = Gathered(lambda text: self._note(app, "error", said_by, text))
        for line in stream or []:
            faults.add(line)
        faults.flush()

    def started(self) -> "Workers":
        for prefix, mount in list(self._mounts.items()):
            self.start(prefix, mount)
        return self

    def listed(self) -> dict:
        """The workers that were started, by the prefix of their app and their name: {"pid", "began", "code"}.
        code: None while it runs, else what it ended with. One that was ended on purpose, or never started, is not
        listed."""
        found: dict[str, dict] = {}
        for (prefix, name), process in list(self._running.items()):
            found.setdefault(prefix, {})[name] = {"pid": getattr(process, "pid", None), "began": self._began.get((prefix, name), 0.0),
                                                  "code": getattr(process, "poll", lambda: None)()}
        return found

    def restart(self, prefix: str, mount, name: str | None = None) -> None:
        """The workers of one app anew, or the one that is named: what runs is ended first."""
        self.end(prefix, name)
        self.start(prefix, mount, name)

    def _ended(self, processes: list) -> None:
        for process in processes:
            process.terminate()
        for process in processes:
            try:
                process.wait(PATIENCE_SECONDS)
            except subprocess.TimeoutExpired:
                process.kill()

    def end(self, prefix: str, name: str | None = None) -> None:
        """The workers of one app, when that app leaves the host, or the one that is named."""
        going = [key for key in list(self._running) if key[0] == prefix and name in (None, key[1])]
        for key in going:
            self._began.pop(key, None)
        self._ended([self._running.pop(key) for key in going])

    def stop(self) -> None:
        self._ended(list(self._running.values()))
        self._running, self._began = {}, {}
