"""What an agent does that works for another one, shown where the other one is watched.

The agent of the workspace hands a task to the agent of an app. Both are chats of this host: the one a person
looks at, the other nobody sees. The host hears every event of the second and passes it into the stream of the
first, as it happens, marked as handed (agents/events.py: HANDED) with the name of the app it comes from."""
from __future__ import annotations

import queue
import threading
from typing import Callable, Iterator

from .agents import ASK, DONE, ERROR, GATE, HANDED, TEXT, TOOL, Event

PASSED = (TEXT, TOOL, ASK, ERROR, GATE)
END = object()


class Relay:
    def __init__(self) -> None:
        self._heard: dict[str, queue.Queue] = {}  # chat somebody watches -> what is passed into it

    def tell(self, chat: str, event: Event) -> None:
        """Passes an event into the stream of that chat. Nobody watching it: nothing happens."""
        heard = self._heard.get(chat)
        if heard:
            heard.put(event)

    def passed(self, to: str, name: str, events: Iterator[Event]) -> Iterator[Event]:
        """The events of the agent that works, unchanged; each is also told to the chat it works for."""
        try:
            for event in events:
                if event.kind in PASSED:
                    self.tell(to, Event(HANDED, event.text, event.kind, name))
                yield event
        finally:
            self.tell(to, Event(HANDED, "", DONE, name))
            events.close()

    def merged(self, chat: str, events: Iterator[Event], stop: Callable[[], object]) -> Iterator[Event]:
        """The events of a watched chat together with what is passed into it, in the order they come.
        stop: ends the answer when whoever watched has gone."""
        heard = self._heard[chat] = queue.Queue()  # from now on, before anybody reads: nothing passed in is lost
        pump = threading.Thread(target=_pumped, args=(events, heard), daemon=True)
        pump.start()
        return self._read(chat, heard, pump, stop)

    def _read(self, chat: str, heard: queue.Queue, pump: threading.Thread, stop: Callable[[], object]) -> Iterator[Event]:
        try:
            while (item := heard.get()) is not END:
                if isinstance(item, BaseException):
                    raise item
                yield item
        finally:
            self._heard.pop(chat, None)
            if pump.is_alive():
                stop()


def _pumped(events: Iterator[Event], heard: queue.Queue) -> None:
    """The chat's own events go the same way as what is passed in. What it raises is raised to its reader."""
    try:
        for event in events:
            heard.put(event)
    except Exception as error:  # noqa: BLE001
        heard.put(error)
    finally:
        heard.put(END)
