"""Answers that go on without a reader: the agent of a kept chat works to the end also when the page that asked
has gone, and any page reads the answer from its beginning while it is still coming.

An answer runs in a thread of its own and keeps its events until it ended. A reader that leaves ends nothing;
the answer is stopped by stopping the chat. When it ended, what it brought is in the kept chat (keeping.py)."""
from __future__ import annotations

import threading
from typing import Callable, Iterator

from .agents import ASK, ERROR, HANDED, Event


class Answer:
    def __init__(self) -> None:
        self._events, self._ended, self._more = [], False, threading.Condition()

    def add(self, event) -> None:
        with self._more:
            self._events.append(event)
            self._more.notify_all()

    def end(self) -> None:
        with self._more:
            self._ended = True
            self._more.notify_all()

    def waits(self) -> bool:
        """Whether it stands at a question: the agent, or one that works for it, asked and nothing came since."""
        with self._more:
            last = self._events[-1] if self._events else None
        return bool(last) and ASK in (last.kind, last.id if last.kind == HANDED else "")

    def read(self) -> Iterator:
        """Every event from the first one, then those that still come, until the answer ended."""
        at = 0
        while True:
            with self._more:
                self._more.wait_for(lambda at=at: len(self._events) > at or self._ended)
                fresh, ended = self._events[at:], self._ended
            yield from fresh
            at += len(fresh)
            if ended and not fresh:
                return


class Answers:
    def __init__(self) -> None:
        self._running: dict[str, Answer] = {}  # chat -> the answer that is coming
        self._lock = threading.Lock()

    def running(self, chat: str) -> Answer | None:
        with self._lock:
            return self._running.get(chat)

    def begin(self, chat: str, events: Iterator, after: Callable[[], object] = lambda: None) -> Answer:
        """Starts the answer. What keeps it from starting at all is raised here, to whoever asked.
        after: called when it ended."""
        answer, first = Answer(), next(events, None)
        if first is not None:
            answer.add(first)
        with self._lock:
            self._running[chat] = answer
        threading.Thread(target=self._run, args=(chat, answer, events, after), daemon=True).start()
        return answer

    def _run(self, chat: str, answer: Answer, events: Iterator, after: Callable[[], object]) -> None:
        try:
            for event in events:
                answer.add(event)
        except Exception as error:  # noqa: BLE001  what breaks an answer is shown in it, never raised into the host
            answer.add(Event(ERROR, str(error)))
        finally:
            with self._lock:
                self._running.pop(chat, None)
            answer.end()
            after()

