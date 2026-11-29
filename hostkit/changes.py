"""Tells open pages that an app has something new, so no page asks in a rhythm. A page listens on one
stream for the whole host; what it hears is only where to look, never the data itself."""
from __future__ import annotations

import asyncio
import threading
from typing import AsyncIterator

STILL_HERE_SECONDS = 25     # a line now and then, so a proxy keeps the stream and a lost reader is noticed
WAITING = 100               # what a slow reader may have waiting; beyond it the news is dropped, it looks anyway


class Changes:
    def __init__(self) -> None:
        self._readers: set = set()      # of (loop, queue), one per open stream
        self._lock = threading.Lock()

    def publish(self, place: str) -> None:
        """place: the prefix of the app that changed, "" for the one at the root. From any thread."""
        with self._lock:
            readers = list(self._readers)
        for loop, queue in readers:
            try:
                loop.call_soon_threadsafe(self._put, queue, place)
            except RuntimeError:  # that reader's server has ended
                pass

    @staticmethod
    def _put(queue: asyncio.Queue, place: str) -> None:
        if not queue.full():
            queue.put_nowait(place)

    async def listen(self) -> AsyncIterator[str | None]:
        """The places as they change, and None when nothing happened for a while."""
        reader = (asyncio.get_running_loop(), asyncio.Queue(WAITING))
        with self._lock:
            self._readers.add(reader)
        try:
            while True:
                try:
                    yield await asyncio.wait_for(reader[1].get(), STILL_HERE_SECONDS)
                except asyncio.TimeoutError:
                    yield None
        finally:
            with self._lock:
                self._readers.discard(reader)
