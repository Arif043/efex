"""The contract every coding agent fulfils.

An agent here is a program on the PATH that is started as a process and writes one event per
line. A new agent is one subclass: how to start it without a terminal (command), how to hand
it a message (encode) and how to read its output lines (events).

Whoever builds on agents says what an agent may do once, as a Brief, and every kind makes of it what it can
(briefed): one allows tools by name, another draws a sandbox. What only one kind needs, a file of its own form
beside a subagent or a place in the user's folder, that kind says itself (forms, lend). Nobody outside this
package names a kind: they are listed in KINDS (__init__.py).
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

from .events import ERROR, LIMIT, AgentError, Event

ANSWER_SECONDS = 10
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


@dataclass(frozen=True)
class Brief:
    """What an agent may do for whoever starts it, said once for every kind of agent."""
    call: str = ""          # the one command line it may run by itself, as it is typed; empty: none
    tools: tuple = ()       # what else it may use without a question, by the names the contract gives
    helpers: dict = field(default_factory=dict)  # subagents it may hand work to: name -> definition
    helpers_in: Path | None = None  # the folder those definitions lie in, with the forms a kind wrote beside them
    network: bool = False   # its commands may reach the network
    markers: tuple = ()     # names of files that mark the folder its instructions begin in
    writable: tuple = ()    # folders it may write to besides the one it starts in
    closed: Callable[[], tuple] = tuple  # folders and files it may not even read, asked at every start: they change while a host runs


class Agent(ABC):
    name: str  # key in requests
    label: str  # what a person reads
    logo: str = ""  # name of the maker's mark, for a frontend
    keeps_running: bool = False  # one process serves several turns
    asks: bool = False  # can ask for permission and take the answer (reply)
    quick: str = DEFAULT  # its quickest model, for a small question beside a conversation (AgentChat.aside)
    in_turn: bool = True  # takes its turn when the choice of the agent is left open; False: only when it is named
    instructions: str = "AGENTS.md"  # the file of a folder this kind reads by itself
    get: str = ""  # where a person finds how to install it
    sign_in: str = ""  # what they type to sign in to it
    shelf: tuple = ()  # (folder, suffix): where below a person's folder this kind looks for subagents, e.g. (".x/agents", ".md")

    @classmethod
    def briefed(cls, brief: Brief) -> "Agent":
        """The agent of this kind that may do what the brief says. A kind that is listed in KINDS says how."""
        raise NotImplementedError(f"{cls.__name__} does not say what it makes of a brief")

    @classmethod
    def forms(cls, folder: Path, helpers: dict) -> dict:
        """file -> text: what this kind needs beside the definitions of subagents to read them. None by default."""
        return {}

    @classmethod
    def lend(cls, folder: Path, helpers: dict, home: Path) -> list:
        """Puts the subagents where an agent of this kind that a person starts by hand finds them, below home.
        Returns the files that are there now through this call. None by default."""
        return []

    _ready = False

    def __init__(self, binary: str) -> None:
        self._binary = binary  # the program to start, found on the PATH

    def available(self) -> bool:
        """Can this agent be started on this computer?"""
        return shutil.which(self._binary) is not None

    def signed_in(self) -> bool | None:
        """Whether a person has signed in to it. None: this kind cannot say, or did not answer."""
        return None

    def ready(self) -> bool:
        """Whether it can answer: it is installed, and nothing says that nobody is signed in. A yes is remembered; a
        no is asked again, since the person may sign in meanwhile."""
        if not self.available():
            return False
        self._ready = self._ready or self.signed_in() is not False
        return self._ready

    def asked(self, *args: str) -> subprocess.CompletedProcess | None:
        """What the program answers to a short question about itself; None if it cannot be asked."""
        try:
            return subprocess.run([self._binary, *args], stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=ANSWER_SECONDS, check=False)
        except (OSError, subprocess.SubprocessError):
            return None

    def speaking(self, model: str) -> list[str]:
        """The command line where it is only asked something beside the conversations and is to do nothing
        (AgentChat.aside). As for a new conversation, unless the kind can be started without its tools."""
        return self.command("", model)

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

    def reply(self, asked: Event, allow: bool, answers: dict | None = None) -> str:
        """The answer to a question of the agent, for its standard input. Only where asks is True.
        answers: what the person said, if the agent put questions to them (`questions` in the input it asked with)."""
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
