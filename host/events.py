"""Events of the apps: what an app reports is fetched, checked against what its contract declares, and
handed to the one subscriber of the host.

An app never calls anyone with data. It keeps its events; the host asks for those after a cursor. The
address an app is given (lifecycle.onMounted) only wakes the host, so nothing is lost while no host runs."""
from __future__ import annotations

import threading
from dataclasses import dataclass
from datetime import date

from .contract import App, HostError
from .routes import fill

INFO, WARNING, ERROR = "info", "warning", "error"  # how much a note of the host weighs
KINDS = {"text": str, "id": str, "date": str, "number": (int, float), "bool": bool}


@dataclass(frozen=True)
class Event:
    app: str     # the name the app is mounted under
    id: int      # its number in the app's own count
    type: str
    time: str
    args: dict


class Subscriber:
    """Who receives the events of a host. A host has one or none."""

    def receive(self, event: Event) -> None:
        raise NotImplementedError

    def idle(self) -> None:
        """Called every few seconds and after each delivery: time for work that waits."""

    def ran(self, app: str, order: dict, state: str, answer: str) -> None:
        """A run an app ordered for one of its own agents ended (orders.py)."""

    def used(self, **answer) -> None:
        """An agent of an app answered, and this is what it took (spending.py)."""

    def noted(self, app: str, level: str, source: str, text: str) -> None:
        """Something the host saw of an app that nobody would see otherwise (host.py: note)."""


class Cursors:
    """Up to which event each app was read. In memory; a subscriber that must not see an event twice
    after a restart brings its own."""

    def __init__(self) -> None:
        self._known: dict[str, int] = {}

    def get(self, app: str) -> int:
        return self._known.get(app, 0)

    def set(self, app: str, cursor: int) -> None:
        self._known[app] = cursor


def _fits(kind: str, value) -> bool:
    if kind == "date":
        try:
            return isinstance(value, str) and bool(date.fromisoformat(value[:10]))
        except ValueError:
            return False
    return isinstance(value, KINDS[kind]) and not (kind == "number" and isinstance(value, bool))


def checked(app: App, name: str, raw: dict) -> Event:
    """The event as the contract allows it. An undeclared type or a wrong argument is a defect of the app."""
    declared = (app.event_types.get(raw.get("type")) or {}).get("args")
    args = raw.get("args")
    if declared is None or not isinstance(args, dict) or set(args) != set(declared):
        raise HostError(f"{name}: event {raw.get('type')!r} is not what the contract declares")
    wrong = [key for key, kind in declared.items() if kind not in KINDS or not _fits(kind, args[key])]
    if wrong:
        raise HostError(f"{name}: event {raw['type']} has wrong arguments: {wrong}")
    return Event(name, int(raw["id"]), raw["type"], str(raw.get("time", "")), args)


class Pump:
    """Fetches what is new from an app and delivers it. One at a time, so no event is delivered twice."""

    def __init__(self, subscriber: Subscriber, cursors: Cursors | None = None) -> None:
        self._subscriber, self._cursors, self._lock = subscriber, cursors or Cursors(), threading.Lock()
        self.rejected: list[str] = []  # defects of apps, newest last, for whoever looks after the host

    def wake(self, mount) -> int:
        """Returns how many events were delivered. An app without events delivers none."""
        if not mount.app.events_read:
            return 0
        with self._lock:
            data = mount.cli.json(fill(mount.app.events_read, {"cursor": str(self._cursors.get(mount.name))}))
            delivered = sum(self._deliver(mount, raw) for raw in data.get("events", []))
            self._cursors.set(mount.name, int(data.get("cursor", 0)))
        self._subscriber.idle()
        return delivered

    def _deliver(self, mount, raw: dict) -> bool:
        try:
            self._subscriber.receive(checked(mount.app, mount.name, raw))
            return True
        except HostError as error:
            self.rejected = [*self.rejected[-49:], str(error)]
            self._subscriber.noted(mount.name, WARNING, "events", f"An event was not taken: {error}")
            return False

    def idle(self) -> None:
        self._subscriber.idle()

    def ran(self, *told) -> None:
        self._subscriber.ran(*told)

    def used(self, **answer) -> None:
        self._subscriber.used(**answer)

    def noted(self, *told) -> None:
        self._subscriber.noted(*told)
