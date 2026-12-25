"""Pi without a terminal: one process per turn, the session id carries the conversation.

Pi draws no sandbox and asks nothing: it may run any command and write anywhere its user may. A brief's limits
(the one command, the folders it may write to, no network) are therefore not kept by this kind. So it takes no
turn when the choice is left open (in_turn): whoever wants Pi names it. It has no subagents of its own either;
a helper an app orders is started as an agent by itself, with any kind.

It reads the AGENTS.md of the folder it starts in and of those above, and uses the models of the providers its
user signed in to (pi auth); which those are it says itself (--list-models)."""
from __future__ import annotations

import subprocess

from .agent import DEFAULT, Agent, Brief, Model, failure, json_line
from .events import DONE, SESSION, TEXT, TOOL, USED, Event
from .usage import of_pi

CATALOG_SECONDS = 10
SAID = 160  # letters of what a tool was called with, as a chat shows it


class Pi(Agent):
    name, label, logo, keeps_running, asks, in_turn = "pi", "Pi", "pi", False, False, False

    get, sign_in = "https://pi.dev", "pi auth login <provider>"

    @classmethod
    def briefed(cls, brief: Brief) -> "Pi":
        """Nothing of the brief can be kept: Pi has no way to be told what it may not do."""
        return cls()

    def __init__(self, binary: str = "pi", models: tuple[Model, ...] | None = None) -> None:
        """models: a fixed list instead of the one Pi reports itself."""
        super().__init__(binary)
        self._models = models

    def models(self) -> tuple[Model, ...]:
        if self._models is None:
            self._models = (Model(DEFAULT, "Default"), *self._catalog())
        return self._models

    def _catalog(self) -> list[Model]:
        """The models of the providers Pi can reach, as "provider/model". Empty if it cannot be asked."""
        try:
            done = subprocess.run([self._binary, "--list-models"], capture_output=True, text=True, timeout=CATALOG_SECONDS, check=False)
        except (OSError, subprocess.SubprocessError):
            return []
        rows = [line.split() for line in done.stdout.splitlines()[1:]]  # the first line names the columns
        return [Model(f"{row[0]}/{row[1]}", row[1]) for row in rows if len(row) >= 2]

    def command(self, session: str, model: str) -> list[str]:
        """--no-approve: what a folder brings along besides its instructions (extensions, settings) is left out,
        so no run waits for a person to trust the folder."""
        flags = ["--print", "--mode", "json", "--no-approve"]
        flags += ["--session", session] if session else []
        return [self._binary, *flags, *(["--model", model] if self.checked(model) else [])]

    def encode(self, message: str) -> str:
        return message

    def events(self, line: str) -> list[Event]:
        data = json_line(line)
        kind = data.get("type")
        if kind == "session":
            return [Event(SESSION, str(data.get("id", "")))]
        if kind == "message_update":
            said = data.get("assistantMessageEvent") or {}
            return [Event(TEXT, str(said.get("delta", "")))] if said.get("type") == "text_delta" else []
        if kind == "tool_execution_start":
            return [Event(TOOL, self._called(str(data.get("toolName", "")), data.get("args") or {}))]
        if kind == "turn_end":
            message = data.get("message") or {}
            used = of_pi(message)
            return [*([Event(USED, used=used)] if used else []), *self._ended(message)]
        return [Event(DONE)] if kind == "agent_settled" else []

    @staticmethod
    def _called(tool: str, args: dict) -> str:
        """A tool and what it was called with, in one line: the command of a shell, the file of the others."""
        about = args.get("command") or args.get("path") or args.get("file_path") or args.get("pattern") or ""
        return f"{'Shell' if tool == 'bash' else tool.capitalize()}: {str(about)[:SAID]}".rstrip(": ")

    @staticmethod
    def _ended(message: dict) -> list[Event]:
        """An answer that ended: a blank line after what was said, or the reason it broke off."""
        if message.get("stopReason") == "error":
            return [failure(str(message.get("errorMessage") or "Pi could not answer."))]
        spoke = any(part.get("type") == "text" and part.get("text") for part in message.get("content") or [] if isinstance(part, dict))
        return [Event(TEXT, "\n\n")] if spoke else []
