"""A host and the apps mounted in it, apart from the server that answers for them."""
from __future__ import annotations

from dataclasses import dataclass, field

from .agents import AgentChat

from .access import Access
from .attachments import Attachments
from .cli import Cli
from .contract import App, HostError
from .speech import Transcriber


@dataclass(frozen=True)
class Mounted:
    """One app as this host runs it: its contract, its command line for one working directory, its chat."""
    app: App
    cli: Cli
    chat: AgentChat
    attachments: Attachments
    name: str = ""      # the name it is mounted under, for its events
    helper: object = None  # name -> AgentChat: one of its subagents as an agent of its own (chat.py)
    logs: object = None  # logs.Spool: what its scripts logged and the host has not taken yet


@dataclass(frozen=True)
class Host:
    token: str          # the key the host's own agents call with; no person ever sees it
    mounts: dict        # prefix -> Mounted. "" serves an app at the root, "apps/shop" below it
    speech: Transcriber
    pump: object = None  # events.Pump, if this host has a subscriber
    access: Access | None = None    # who may call; without one, nobody
    changes: object = None  # changes.Changes: tells open pages that an app has something new
    workers: object = None  # workers.Workers: the commands apps keep running beside the host
    wake_key: str = ""  # what an app's wake call carries, if the host is reachable by others
    mounting: object = None  # mounting.Mounting, if the apps may change while the host runs
    orders: object = None  # orders.Orders: the runs apps order for their own agents
    hooks: object = None  # hooks.Hooks: answers the webhooks of the apps
    relay: object = None  # relay.Relay: shows what an agent does where the one it works for is watched
    spending: object = None  # spending.Spending: tells the subscriber what every answer took
    keeper: object = None  # keeping.Keeper: keeps the chats of the apps it names
    answers: object = None  # answers.Answers: the answers of kept chats, which go on without a reader
    public: str = ""  # the address others reach this host by, for what an app tells a service outside
    told: dict = field(default_factory=dict)  # further values the composer hands every app when it comes in, e.g. efex's {notes}
    finder: object = None  # (words, language, user, within) -> [{kind, title, detail, open}]: what Spotlight finds on every page, given by the composer. within: what the apps hold, which takes longer
    secrets: object = None  # (app, name) -> value of a secret an app's contract names, kept by the composer (cli.py)
    closed: object = None  # (app) -> the folders and files the agents of that app may not read, given by the composer

    def settled(self) -> None:
        """The apps are again the ones the host's starter names. Asked after whatever may have changed them."""
        if self.mounting:
            self.mounting.settle(self.mounts)

    def who(self, headers, method: str) -> str | None:
        """Who calls the API, or None if the call is not allowed."""
        return self.access.who(headers, method) if self.access else None

    def woken(self, mount: "Mounted", key: str) -> int | None:
        """An app says it has something new. None: the call did not come from an app of this host."""
        return self.wake(mount) if not self.wake_key or key == self.wake_key else None

    def note(self, app: str, level: str, source: str, text: str) -> None:
        """Keeps what the host saw of an app: a command that broke, a worker that ended, a run that began. Whoever
        listens to this host keeps it (events.py: Subscriber.noted); a note never breaks what it is about."""
        try:
            if self.pump:
                self.pump.noted(app, level, source, text.strip()[:4000])
        except Exception:  # noqa: BLE001
            pass

    def heard(self, mount: Mounted) -> None:
        """Takes what the scripts of the app logged since the last look into the record."""
        for entry in mount.logs.taken() if mount.logs else []:
            self.note(mount.name, entry["level"], entry["source"], entry["text"])

    def wake(self, mount: Mounted) -> int:
        """Looks for new events of the app and tells its open pages. Never fails the request that caused the look."""
        try:
            return self.pump.wake(mount) if self.pump else 0
        except (HostError, ValueError, OSError) as error:
            self.note(mount.name, "error", "events", f"Its events could not be read: {error}")
            return 0
        finally:
            self.heard(mount)
            self.changed(mount)
            if self.orders:  # what is new may be work the app wants done
                self.orders.look(self, self._prefix(mount), mount)

    def _prefix(self, mount: Mounted) -> str:
        return next((prefix for prefix, held in list(self.mounts.items()) if held is mount), "")

    def changed(self, mount: Mounted) -> None:
        """Open pages are told to look at this app again."""
        if self.changes:
            self.changes.publish(self._prefix(mount))

    def find(self, path: str) -> tuple[Mounted, str] | None:
        """The app the path belongs to and the rest of the path. The longest prefix wins."""
        path = path.lstrip("/")
        for prefix, mount in sorted(list(self.mounts.items()), key=lambda held: len(held[0]), reverse=True):
            if not prefix or path == prefix or path.startswith(prefix + "/"):
                return mount, path[len(prefix):].lstrip("/")
        return None
