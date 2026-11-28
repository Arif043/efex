"""The contract every coding agent fulfils.

An agent here is a program on the PATH that is started as a process and writes one event per
line. A new agent is one subclass: how to start it without a terminal (command), how to hand
it a message (encode) and how to read its output lines (events).
"""
from __future__ import annotations

import json
import re
import shutil
from abc import ABC, abstractmethod
from dataclasses import dataclass

from .events import ERROR, LIMIT, AgentError, Event

DEFAULT = ""  # the model the agent picks itself
# How a used-up quota reads in an error text, whatever agent says it.
LIMIT_WORDS = re.compile(r"usage limit|rate limit|limit reached|quota|too many requests|\b429\b", re.IGNORECASE)


def failure(text: str) -> Event:
    """An error of the agent. One that says the quota is used up is a limit, so a router can move on."""
    return Event(LIMIT if LIMIT_WORDS.search(text) else ERROR, text)


@dataclass(frozen=True)
class Model:
    id: str  # what the agent's command line takes; DEFAULT for the agent's own choice
    label: str


class Agent(ABC):
    name: str  # key in requests
    label: str  # what a person reads
    logo: str = ""  # name of the maker's mark, for a frontend
    keeps_running: bool = False  # one process serves several turns
    asks: bool = False  # can ask for permission and take the answer (reply)

    def __init__(self, binary: str) -> None:
        self._binary = binary  # the program to start, found on the PATH

    def available(self) -> bool:
        """Can this agent be started on this computer?"""
        return shutil.which(self._binary) is not None

    @abstractmethod
    def models(self) -> tuple[Model, ...]:
        """The models a user may choose from. The first one is the default."""

    @abstractmethod
    def command(self, session: str, model: str) -> list[str]:
        """The process to start. With a session it continues that conversation."""

    @abstractmethod
    def encode(self, message: str) -> str:
        """The message as the agent wants it on its standard input."""

    @abstractmethod
    def events(self, line: str) -> list[Event]:
        """One line of the agent's output as events. A line that says nothing gives none."""

    def reply(self, asked: Event, allow: bool) -> str:
        """The answer to a question of the agent, for its standard input. Only where asks is True."""
        raise AgentError(f"{self.label} cannot be answered")

    def describe(self) -> dict:
        return {"name": self.name, "label": self.label, "logo": self.logo, "available": self.available(),
                "keeps_running": self.keeps_running, "asks": self.asks,
                "models": [{"id": m.id, "label": m.label} for m in self.models()]}

    def checked(self, model: str) -> str:
        """Only a model from the list reaches the command line."""
        if model not in {m.id for m in self.models()}:
            raise AgentError(f"{self.label} has no model '{model}'")
        return model


def json_line(line: str) -> dict:
    try:
        data = json.loads(line)
    except ValueError:
        return {}
    return data if isinstance(data, dict) else {}
