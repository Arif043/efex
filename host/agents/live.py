"""Conversations with an agent and the processes behind them. A conversation lives as long as
it is kept here. The process of an idle one is closed, so that a chat nobody writes in holds no
agent; the conversation stays, and the kept session id starts a process for it again, as after a
stopped or crashed one. How large its context grows is the agent's own care. Only a conversation
nobody went on with for a day is forgotten."""
from __future__ import annotations

import subprocess
import threading
import time
from collections import deque
from dataclasses import dataclass, field
from typing import Iterator

from .events import ASK, DONE, ERROR, AgentError, Event

IDLE_SECONDS = 15 * 60  # without a message this long, the process of a conversation ends
KEPT_SECONDS = 24 * 60 * 60  # without a message this long, the conversation itself is forgotten
LAST_SECONDS = 5  # how long an agent that answered its one turn may take to end


class Running:
    """One started agent. A turn writes one message and reads until the agent says it is done."""

    def __init__(self, agent, process) -> None:
        self.agent, self._process, self.began = agent, process, time.time()
        self._busy, self._writing = threading.Lock(), threading.Lock()
        self._asked: dict[str, Event] = {}
        self._closed = self._spent = False

    def alive(self) -> bool:
        return self._process.poll() is None

    @property
    def pid(self) -> int | None:
        """Which process of this computer it is, for whoever shows what runs."""
        return getattr(self._process, "pid", None)

    def ready(self) -> bool:
        """Whether it takes another message: it runs, and is not an agent that answered its one turn."""
        return self.alive() and not self._spent

    @property
    def stopped(self) -> bool:
        """Ended on purpose: by the user, or because it was no longer needed."""
        return self._closed

    def close(self) -> None:
        self._closed = True
        if self.alive():
            self._process.kill()

    def _write(self, text: str) -> None:
        with self._writing:  # a turn and an answer to a question come from different threads
            self._process.stdin.write(text)
            self._process.stdin.flush()

    def turn(self, message: str) -> Iterator[Event]:
        if not self._busy.acquire(blocking=False):
            raise AgentError("The agent is still answering the previous message")
        try:
            self._write(self.agent.encode(message))
            if not self.agent.keeps_running:
                self._process.stdin.close()
            yield from self._answer()
        finally:
            self._asked.clear()
            self._rested()
            self._busy.release()

    def _rested(self) -> None:
        """An agent that serves one turn has said all it will; it is given a moment to end by itself, so what it
        still writes down of the conversation is there for the process that goes on with it."""
        if self.agent.keeps_running:
            return
        self._spent = True
        try:
            self._process.wait(timeout=LAST_SECONDS)
        except subprocess.TimeoutExpired:
            pass  # it lingers: whoever starts the next process closes this one

    def answer(self, request: str, allow: bool, answers: dict | None = None) -> bool:
        """The user's yes or no to a question of the agent. False if nothing was asked under this id."""
        asked = self._asked.pop(request, None)
        if asked is None or not self.alive():
            return False
        self._write(self.agent.reply(asked, allow, answers))
        return True

    def _answer(self) -> Iterator[Event]:
        other = deque(maxlen=5)  # last lines that are not events: the reason if the agent fails
        for line in self._process.stdout:
            events = self.agent.events(line)
            if not events and line.strip() and not line.lstrip().startswith("{"):
                other.append(line.strip())
            self._asked.update({event.id: event for event in events if event.kind == ASK})
            yield from events
            if any(event.kind == DONE for event in events):
                return
        if self._process.wait() != 0 and not self._closed:  # ended by us: no error
            yield Event(ERROR, "\n".join(other) or f"{self.agent.label} ended with an error")
        yield Event(DONE)


@dataclass
class Conversation:
    agent: object
    session: str = ""  # how a new process finds this conversation again
    model: str = ""  # the model the running process was started with
    running: Running | None = None
    turns: int = 0
    routed: bool = False  # the router chose the agent, so it may hand the conversation on
    said: list = field(default_factory=list)  # (who, text) of what was said: for a hand-over to another agent

    def has_process(self) -> bool:
        return self.running is not None and self.running.ready()

    def close(self) -> None:
        if self.running:
            self.running.close()


class Pool:
    """The kept conversations by chat. An idle one loses its process and goes on under its session with the
    next message; one that sat for kept_seconds is forgotten."""

    def __init__(self, idle_seconds: float = IDLE_SECONDS, clock=time.monotonic, kept_seconds: float = KEPT_SECONDS) -> None:
        self._idle, self._clock, self._long = idle_seconds, clock, max(kept_seconds, idle_seconds)
        self._kept: dict[str, tuple[Conversation, float]] = {}  # chat -> conversation, time it was put back
        self._lock = threading.Lock()

    def _pop(self, chat: str) -> Conversation | None:
        with self._lock:
            return self._kept.pop(chat, (None, 0.0))[0]

    def take(self, chat: str, agent) -> Conversation | None:
        """The conversation of this chat, if it is with the same agent."""
        found = self._pop(chat)
        if found and found.agent is agent:
            return found
        if found:
            found.close()
        return None

    def agent_of(self, chat: str):
        """The agent a kept conversation is with, without taking it."""
        with self._lock:
            return self._kept[chat][0].agent if chat in self._kept else None

    def keep(self, chat: str, conversation: Conversation) -> None:
        with self._lock:
            self._kept[chat] = (conversation, self._clock())

    def close(self, chat: str) -> bool:
        found = self._pop(chat)
        if found:
            found.close()
        return found is not None

    def held(self) -> list[tuple[str, Conversation]]:
        """The kept conversations by chat, as they stand now, without taking one."""
        with self._lock:
            return [(chat, talk) for chat, (talk, _) in self._kept.items()]

    def rest(self, chat: str) -> bool:
        """Ends the process of one kept conversation before its idle time is up. The conversation stays and goes
        on under its session with the next message. Whether a process ended."""
        with self._lock:  # under the lock, as a sweep: a conversation that is taken meanwhile is not closed under its turn
            talk = self._kept[chat][0] if chat in self._kept else None
            running = bool(talk and talk.running and talk.running.alive())
            if running:
                talk.close()
        return running

    def sweep(self) -> int:
        """Ends the processes of the conversations that sat idle and forgets those nobody went on with for long.
        How many processes it ended."""
        now = self._clock()
        with self._lock:  # under the lock: a conversation that is taken meanwhile is not closed under its turn
            for chat in [chat for chat, (_, kept) in self._kept.items() if kept < now - self._long]:
                self._kept.pop(chat)[0].close()
            idle = [talk for talk, kept in self._kept.values() if kept < now - self._idle and talk.running and talk.running.alive()]
            for talk in idle:
                talk.close()
        return len(idle)

    def close_all(self) -> None:
        with self._lock:
            chats = list(self._kept)
        for chat in chats:
            self.close(chat)
