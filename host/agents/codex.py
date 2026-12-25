"""Codex without a terminal: one process per turn, the session id carries the conversation.
Its sandbox decides what it may do, so it never asks."""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

from . import codex_roles
from .agent import DEFAULT, Agent, Brief, Model, failure, json_line
from .events import DONE, SESSION, TEXT, TOOL, USED, Event
from .usage import of_codex

CATALOG_SECONDS = 10

PROFILE = "host"  # what the permission profile of a start is called
QUICK = "-luna"  # how the name of a model of its quick line ends, e.g. gpt-6-luna

class Codex(Agent):
    name, label, logo, keeps_running, asks = "codex", "Codex", "openai", False, False
    get, sign_in = "https://github.com/openai/codex", "codex login"
    shelf = codex_roles.SHELF

    @classmethod
    def briefed(cls, brief: Brief) -> "Codex":
        """Its sandbox says what it may do: it writes below the folder it starts in and where the brief allows,
        and hands work to the helpers whose role lies beside their definition."""
        return cls(network=brief.network, subagents=codex_roles.roles(brief.helpers_in, brief.helpers),
                   root_markers=brief.markers, writable=brief.writable, closed=brief.closed)

    @classmethod
    def forms(cls, folder: Path, helpers: dict) -> dict:
        return codex_roles.forms(folder, helpers)

    @classmethod
    def lend(cls, folder: Path, helpers: dict, home: Path) -> list:
        return codex_roles.lend(folder, helpers, home)

    def __init__(self, binary: str = "codex", sandbox: str = "workspace-write",
                 models: tuple[Model, ...] | None = None, network: bool = False, subagents: dict | None = None,
                 root_markers: tuple[str, ...] = (), writable: tuple[str, ...] = (), closed=tuple) -> None:
        """sandbox: read-only, workspace-write (writes only below the working directory) or
        danger-full-access. models: a fixed list instead of the catalog Codex reports itself.
        network: its commands may reach the network although they write only below the working directory.
        subagents: who it may hand work to, name -> {"description", "file"}: the file is the role as Codex
        reads it (a .toml with developer_instructions).
        root_markers: names of files that mark the folder its instructions begin in: it reads every AGENTS.md
        from there down to the working directory. Without one, that folder is the next one above with a .git,
        else the working directory alone.
        writable: folders it may write to besides the working directory.
        closed: gives the folders and files none of its commands may read."""
        super().__init__(binary)
        self._sandbox, self._models, self._network, self._subagents = sandbox, models, network, subagents or {}
        self._markers, self._writable, self._closed = tuple(root_markers), tuple(str(folder) for folder in writable), closed

    def _reach(self) -> list[str]:
        """Where its instructions begin and where else it may write, as settings of this one start."""
        settings = ["-c", f"project_root_markers={json.dumps(list(self._markers))}"] if self._markers else []
        return settings + (["-c", f"sandbox_workspace_write.writable_roots={json.dumps(list(self._writable))}"] if self._writable else [])

    def _shut(self) -> list[str]:
        """What it may not read, as a permission profile of this one start. The profile takes the place of the sandbox
        settings, so it says again where it may write and that it reaches the network. A Codex that knows no profiles
        yet keeps to the sandbox settings, which close nothing to reading."""
        closed = [str(path) for path in self._closed()]
        if not closed:
            return []
        files = {**{path: "write" for path in self._writable}, **{path: "deny" for path in closed}}
        table = ", ".join(f"{json.dumps(path)} = {json.dumps(mode)}" for path, mode in files.items())
        profile = {"extends": '":workspace"', "filesystem": f"{{{table}}}", "network.enabled": json.dumps(self._network)}
        return ["-c", f'default_permissions="{PROFILE}"', *(part for key, value in profile.items() for part in ("-c", f"permissions.{PROFILE}.{key}={value}"))]

    def _roles(self) -> list[str]:
        """The subagents as settings of this one start: nothing is written into the user's own configuration."""
        settings = []
        for name, role in self._subagents.items():
            for key, value in (("config_file", role["file"]), ("description", role["description"])):
                settings += ["-c", f"agents.{name}.{key}={json.dumps(str(value))}"]
        return settings

    def signed_in(self) -> bool | None:
        done = self.asked("login", "status")
        if done and done.returncode == 0:
            return True
        return False if done and "not logged in" in (done.stdout + done.stderr).lower() else None

    def models(self) -> tuple[Model, ...]:
        if self._models is None:
            self._models = (Model(DEFAULT, "Default"), *self._catalog())
        return self._models

    def _catalog(self) -> list[Model]:
        """The models Codex lists for choosing, in its own order. Empty if it cannot be asked."""
        try:
            done = subprocess.run([self._binary, "debug", "models"], capture_output=True, text=True,
                                  timeout=CATALOG_SECONDS, check=False)
        except (OSError, subprocess.SubprocessError):
            return []
        listed = [m for m in json_line(done.stdout).get("models", []) if isinstance(m, dict)]
        return [Model(str(m["slug"]), str(m.get("display_name") or m["slug"]))
                for m in listed if m.get("slug") and m.get("visibility") == "list"]

    @property
    def quick(self) -> str:
        """Luna, its small and quick line: the newest one of its catalog, which lists the newest first. None there: its own choice."""
        return next((model.id for model in self.models() if model.id.endswith(QUICK)), DEFAULT)

    def speaking(self, model: str) -> list[str]:
        argv = [self._binary, "exec", "--json", "--skip-git-repo-check", "-c", 'sandbox_mode="read-only"', "--ephemeral"]  # it changes nothing, and leaves no session
        return [*argv, "-m", model, "-"] if self.checked(model) else [*argv, "-"]

    def command(self, session: str, model: str) -> list[str]:
        head = [self._binary, "exec", "resume"] if session else [self._binary, "exec"]
        flags = ["--json", "--skip-git-repo-check", "-c", f'sandbox_mode="{self._sandbox}"']
        flags += ["-c", "sandbox_workspace_write.network_access=true"] if self._network else []
        flags += self._roles() + self._reach() + (self._shut() if self._sandbox == "workspace-write" else [])
        if self.checked(model):
            flags += ["-m", model]
        return [*head, *flags, session, "-"] if session else [*head, *flags, "-"]

    def encode(self, message: str) -> str:
        return message

    def events(self, line: str) -> list[Event]:
        data = json_line(line)
        kind = data.get("type")
        if kind == "thread.started":
            return [Event(SESSION, data.get("thread_id", ""))]
        if kind in ("item.started", "item.completed"):
            return self._item(kind, data.get("item") or {})
        if kind == "turn.completed":
            used = of_codex(data)
            return [*([Event(USED, used=used)] if used else []), Event(DONE)]
        if kind in ("error", "turn.failed"):
            return [failure(str((data.get("error") or {}).get("message") or data.get("message", "")))]
        return []

    @staticmethod
    def _item(kind: str, item: dict) -> list[Event]:
        if kind == "item.completed" and item.get("type") == "agent_message":
            return [Event(TEXT, item.get("text", "") + "\n\n")]
        if kind == "item.started" and item.get("type") == "command_execution":
            return [Event(TOOL, f"Shell: {item.get('command', '')}")]
        return []
