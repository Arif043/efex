"""Calls the command line of an app. It is the only way a host reaches a skill: no import, no shared state."""
from __future__ import annotations

import json
import os
import re
import shlex
import subprocess
import sys
from pathlib import Path
from typing import Callable

from .contract import App, HostError

OPTION = re.compile(r"^[a-z][a-z0-9-]*$")
POSITIONAL = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
TIMEOUT_SECONDS = 60


def _option(name: str, value) -> list[str]:
    if not isinstance(name, str) or not OPTION.match(name):
        raise HostError(f"Invalid option: {name!r}")
    if value is None or value is False:
        return []
    if value is True:
        return [f"--{name}"]
    if not isinstance(value, (str, int, float)):
        raise HostError(f"Invalid value for --{name}")
    return [f"--{name}={value}"]


def positional(value) -> str:
    """A bare argument can never be read as an option or leave a folder."""
    if not isinstance(value, str) or not POSITIONAL.match(value):
        raise HostError(f"Invalid argument: {value!r}")
    return value


class Cli:
    def __init__(self, app: App, workdir: Path, run=subprocess.run, env: dict | None = None,
                 secrets: Callable[[str], str] | None = None) -> None:
        """env: variables added to the environment of every call, e.g. where the app logs to (logs.py).
        secrets: name -> value of a secret the contract names, asked at every call, so a value put in while
        the host runs is there at once. Its variable is given also when the value is missing, empty: the
        app learns that its composer keeps it."""
        program = [sys.executable or "python3" if part == "python" else part for part in app.cli]
        program = [str(app.folder / part) if (app.folder / part).is_file() else part for part in program]
        self._head = program + ([app.workdir_option, str(workdir)] if app.workdir_option else [])
        self._app, self._run = app, run
        self.env = dict(env or {})
        self._secrets = secrets
        self.after = lambda: None  # called after every call, e.g. to take what the command logged

    def quoted(self) -> str:
        """The call as an agent has to type it."""
        return " ".join(shlex.quote(part) for part in self._head)

    def command(self, args: list[str]) -> list[str]:
        """The whole call, for whoever starts it as a process of its own."""
        return [*self._head, *args]

    def environment(self) -> dict:
        """What every call adds to the environment: env, and the secrets with their values as they are now."""
        if not self._secrets:
            return dict(self.env)
        return {**self.env, **{secret.env: self._secrets(name) or "" for name, secret in self._app.secrets.items()}}

    def call(self, args: list[str], stdin: str = "", env: dict | None = None) -> subprocess.CompletedProcess:
        """env: variables for this one call, besides those of every call."""
        added = {**self.environment(), **(env or {})}
        given = {"env": {**os.environ, **added}} if added else {}
        try:
            return self._run([*self._head, *args], input=stdin, capture_output=True, text=True,
                             timeout=TIMEOUT_SECONDS, check=False, **given)
        finally:
            self.after()

    def json(self, args: list[str]):
        """The JSON a reading command prints. Its error text becomes the error of the request."""
        done = self.call(args)
        if done.returncode != 0:
            raise HostError(done.stderr.strip().removeprefix("Error: ") or "Command failed")
        return json.loads(done.stdout)

    def page_command(self, request: dict, user: str = "") -> dict:
        """A command a page asks for: only one the contract names, every value checked. user: the account that
        asks; the command is told as HOST_USER, so an app can keep who did what."""
        command, options = request.get("command"), request.get("options") or {}
        if command not in self._app.commands:
            raise HostError(f"Command not available in the frontend: {command!r}")
        if not isinstance(options, dict) or not isinstance(request.get("stdin") or "", str):
            raise HostError("Options must be an object and stdin text")
        flags = [part for name, value in options.items() for part in _option(name, value)]
        done = self.call([command, *flags, *(positional(v) for v in request.get("positional") or [])],
                         request.get("stdin") or "", {"HOST_USER": user} if user else None)
        return {"ok": done.returncode == 0, "output": done.stdout.strip(), "error": done.stderr.strip()}
