"""'service': the host of a root as a service of this computer, so the workspace is there without anyone
starting it: it comes up when the user signs in to the computer and again when it fell. It runs as that user,
because the agents need their sign-in to Claude Code and Codex.

macOS keeps such a service in launchd, Linux in systemd. Each is one way of the same three things: put it in,
take it out, say whether it runs."""
from __future__ import annotations

import hashlib
import html
import os
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from root import Root, RootError

HOME = Path(__file__).resolve().parent.parent
PYTHON = "3.14"
Run = Callable[[list], tuple]  # a command -> (exit code, what it printed)


@dataclass(frozen=True)
class Service:
    """The host of one root: what is started, and what the agents it starts find on their path."""
    root: Path
    command: tuple
    path: str

    @property
    def name(self) -> str:
        """One per root: the folder's name, and a few signs of its whole path so two roots of one name differ."""
        word = re.sub(r"[^a-z0-9]+", "-", self.root.name.lower()).strip("-") or "root"
        return f"efex-{word}-{hashlib.sha1(str(self.root).encode()).hexdigest()[:6]}"

    @property
    def log(self) -> Path:
        return self.root / "efex.log"


def _ran(command: list) -> tuple:
    try:
        done = subprocess.run(command, capture_output=True, text=True)
    except FileNotFoundError:  # e.g. a container or a Linux without systemd
        return 127, f"{command[0]} is not on this computer. Keep the dashboard open with: efex start"
    return done.returncode, (done.stdout + done.stderr).strip()


PLIST = """<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>{label}</string>
  <key>ProgramArguments</key>
  <array>
{command}
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>WorkingDirectory</key><string>{root}</string>
  <key>StandardOutPath</key><string>{log}</string>
  <key>StandardErrorPath</key><string>{log}</string>
  <key>EnvironmentVariables</key>
  <dict><key>PATH</key><string>{path}</string></dict>
</dict>
</plist>
"""


def _plist(service: Service) -> str:
    """The service as launchd reads it. Written by hand: the library for it needs a parser not every Python has."""
    word = lambda value: html.escape(str(value), quote=False)  # noqa: E731
    command = "\n".join(f"    <string>{word(part)}</string>" for part in service.command)
    return PLIST.format(label=f"com.{service.name}", command=command, root=word(service.root), log=word(service.log), path=word(service.path))


class Launchd:
    """macOS: an agent of the signed-in user."""

    def __init__(self, run: Run, home: Path, user: int) -> None:
        self._run, self._home, self._domain = run, home, f"gui/{user}"

    def file(self, service: Service) -> Path:
        return self._home / "Library" / "LaunchAgents" / f"com.{service.name}.plist"

    def install(self, service: Service) -> None:
        file = self.file(service)
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(_plist(service), encoding="utf-8")
        self._run(["launchctl", "bootout", self._domain, str(file)])  # an older one of the same name
        code, said = self._run(["launchctl", "bootstrap", self._domain, str(file)])
        if code:
            raise RootError(f"launchd did not take the service: {said}")

    def remove(self, service: Service) -> None:
        self._run(["launchctl", "bootout", self._domain, str(self.file(service))])
        self.file(service).unlink(missing_ok=True)

    def running(self, service: Service) -> bool:
        return self._run(["launchctl", "print", f"{self._domain}/com.{service.name}"])[0] == 0


UNIT = """[Unit]
Description=efex workspace {root}
After=network-online.target

[Service]
WorkingDirectory={root}
Environment=PATH={path}
ExecStart={command}
Restart=on-failure
RestartSec=3
KillSignal=SIGTERM
TimeoutStopSec=30
StandardOutput=append:{log}
StandardError=append:{log}

[Install]
WantedBy=default.target
"""


def _quoted(part: str) -> str:
    """One word of a command as systemd reads it."""
    return '"' + part.replace("\\", "\\\\").replace('"', '\\"').replace("%", "%%") + '"'


class Systemd:
    """Linux: a service of the user. It ends when they sign out, unless 'loginctl enable-linger' was run for them."""

    def __init__(self, run: Run, home: Path) -> None:
        self._run, self._home = run, home

    def file(self, service: Service) -> Path:
        return self._home / ".config" / "systemd" / "user" / f"{service.name}.service"

    def install(self, service: Service) -> None:
        file = self.file(service)
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(UNIT.format(root=service.root, path=service.path, log=service.log,
                                    command=" ".join(_quoted(part) for part in service.command)), encoding="utf-8")
        self._run(["systemctl", "--user", "daemon-reload"])
        code, said = self._run(["systemctl", "--user", "enable", "--now", file.name])
        if code:
            file.unlink(missing_ok=True)
            raise RootError(f"systemd did not take the service: {said}")

    def remove(self, service: Service) -> None:
        self._run(["systemctl", "--user", "disable", "--now", self.file(service).name])
        self.file(service).unlink(missing_ok=True)
        self._run(["systemctl", "--user", "daemon-reload"])

    def running(self, service: Service) -> bool:
        return self._run(["systemctl", "--user", "is-active", "--quiet", self.file(service).name])[0] == 0


def keeper(platform: str = sys.platform, run: Run = _ran, home: Path | None = None):
    """Who keeps services on this computer."""
    home = home or Path.home()
    if platform == "darwin":
        return Launchd(run, home, os.getuid())
    if platform.startswith("linux"):
        return Systemd(run, home)
    raise RootError("A service is kept by launchd (macOS) or systemd (Linux). On this computer start the host with 'web'.")


def service_of(root: Root, args, uv: str | None = None) -> Service:
    """The service that serves this root as 'web' would, with the same options."""
    uv = uv or shutil.which("uv")
    if not uv:
        raise RootError("The host is started with uv, which is not installed: https://docs.astral.sh/uv/")
    names = [part for name in args.public_name for part in ("--public-name", name)]
    command = (uv, "run", "--python", PYTHON, "--with-requirements", str(HOME / "requirements.txt"), "python",
               str(HOME / "scripts" / "efex.py"), "--root", str(root.folder), "web", "--port", str(args.port), "--bind", args.bind, *names)
    return Service(root.folder, command, os.environ.get("PATH", ""))


def _installed(root: Root, args, kept, service: Service) -> str:
    if not root.exists():
        raise RootError(f"{root.folder} is no root yet: run 'init' first")
    kept.install(service)
    shown = "127.0.0.1" if args.bind in ("0.0.0.0", "::") else args.bind
    reached = " and from the network at the address of this computer" if shown != args.bind else ""
    return (f"Service {service.name} installed: http://{shown}:{args.port}{reached}, written to {kept.file(service)}.\n"
            f"It starts when you sign in to this computer and again when it fell. What it prints: {service.log}\n"
            "People sign in with an account: 'users add <name>'.")


def service(root: Root, args, kept=None) -> None:
    kept = kept or keeper()
    found = service_of(root, args)
    if args.action == "install":
        return print(_installed(root, args, kept, found))
    if args.action == "remove":
        kept.remove(found)
        return print(f"Service {found.name} removed. The root and its data stay where they are.")
    state = "runs" if kept.running(found) else ("is installed but does not run" if kept.file(found).is_file() else "is not installed")
    print(f"Service {found.name} {state}.")
