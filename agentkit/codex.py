"""Codex without a terminal: one process per turn, the session id carries the conversation.
Its sandbox decides what it may do, so it never asks."""
from __future__ import annotations

import json

import subprocess

from .agent import DEFAULT, Agent, Model, failure, json_line
from .events import DONE, SESSION, TEXT, TOOL, Event

CATALOG_SECONDS = 10


class Codex(Agent):
    name, label, logo, keeps_running, asks = "codex", "Codex", "openai", False, False

    def __init__(self, binary: str = "codex", sandbox: str = "workspace-write",
                 models: tuple[Model, ...] | None = None, network: bool = False, subagents: dict | None = None) -> None:
        """sandbox: read-only, workspace-write (writes only below the working directory) or
        danger-full-access. models: a fixed list instead of the catalog Codex reports itself.
        network: its commands may reach the network although they write only below the working directory.
        subagents: who it may hand work to, name -> {"description", "file"}: the file is the role as Codex
        reads it (a .toml with developer_instructions)."""
        super().__init__(binary)
        self._sandbox, self._models, self._network, self._subagents = sandbox, models, network, subagents or {}

    def _roles(self) -> list[str]:
        """The subagents as settings of this one start: nothing is written into the user's own configuration."""
        settings = []
        for name, role in self._subagents.items():
            for key, value in (("config_file", role["file"]), ("description", role["description"])):
                settings += ["-c", f"agents.{name}.{key}={json.dumps(str(value))}"]
        return settings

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

    def command(self, session: str, model: str) -> list[str]:
        head = [self._binary, "exec", "resume"] if session else [self._binary, "exec"]
        flags = ["--json", "--skip-git-repo-check", "-c", f'sandbox_mode="{self._sandbox}"']
        flags += ["-c", "sandbox_workspace_write.network_access=true"] if self._network else []
        flags += self._roles()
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
            return [Event(DONE)]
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
