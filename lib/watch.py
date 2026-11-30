"""Tells the pages of the host when what a root keeps has changed, whoever changed it: an agent of the host,
or a command line beside it that the host knows nothing of. So a call rings at once and the inbox is never stale."""
from __future__ import annotations

import threading
import time

from calls import Calls
from desk import Desk


def seen(desk: Desk) -> tuple:
    """What a page would show differently: the call that rings, and the newest item of the inbox."""
    return (Calls(desk).ringing() or {}).get("id"), desk.rows("select max(id) as newest from items")[0]["newest"]


class Watch:
    def __init__(self, look, told, step: float = 1.0) -> None:
        self._look, self._told, self._step, self._last = look, told, step, look()

    def glance(self) -> None:
        now = self._look()
        if now != self._last:
            self._last = now
            self._told()

    def _run(self) -> None:
        while True:
            time.sleep(self._step)
            self.glance()

    def start(self) -> None:
        threading.Thread(target=self._run, daemon=True).start()
