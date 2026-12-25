"""Puts apps together into one host and serves it until it is stopped."""
from __future__ import annotations

import secrets
import signal
import sys
import tempfile
import threading
import time
import webbrowser
from dataclasses import replace
from pathlib import Path
from urllib.parse import quote

from .agents import Pool

from .attachments import Attachments
from .changes import Changes
from .chat import agent_chat, helper_chat
from .orders import Orders
from .cli import Cli
from .contract import load
from .events import Pump
from .host import Host, Mounted
from .listen import Listen, Server, addresses
from .mounting import Mounting
from .routes import fill
from .speech import local_transcriber
from .answers import Answers
from .hooks import Hooks
from .logs import Spool
from .relay import Relay
from .spending import Spending
from .subagents import lent
from .workers import Workers

SWEEP_SECONDS = 60
IDLE_SECONDS = 5
LOOK_SECONDS = 60


def mounted(skill: Path, workdir: Path, files: Path, idle_seconds: float = 900, address: dict | None = None,
            name: str = "", markers: tuple = (), secrets=None, closed=None) -> Mounted:
    """The app of a skill for one working directory. files: where its chats keep attached files.
    markers: names of files that mark the folder the apps are composed in (chat.py).
    secrets: (app, name) -> value, what the composer keeps for the secrets an app's contract names (cli.py).
    closed: (app) -> the folders and files its agents may not read, e.g. those of the other apps."""
    app = load(skill)
    logs = Spool(files / "_logs" / f"{name or app.name}.jsonl")
    kept = (lambda secret: secrets(name or app.name, secret)) if secrets and app.secrets else None
    cli = Cli(app, workdir, env=logs.env, secrets=kept)
    shut = (lambda: tuple(closed(name or app.name))) if closed else tuple
    chat = agent_chat(app, cli, workdir, Pool(idle_seconds), address, markers, shut)
    helper = lambda subagent: helper_chat(app, workdir, Pool(idle_seconds), subagent, markers, shut)  # noqa: E731
    return Mounted(app, cli, chat, Attachments(files / (name or app.name), app.attached), name or app.name, helper, logs)


def host_of(apps: dict, files: Path, idle_seconds: float = 900, url: str = "", pump: Pump | None = None) -> Host:
    """apps: prefix -> (skill folder, working directory[, markers]), see mounted.
    The prefix "" puts an app at the root. An app is named after the last part of its prefix."""
    token = secrets.token_urlsafe(24)
    address = {"HOST_URL": url, "HOST_TOKEN": token} if url else None
    mounts = {prefix.strip("/"): mounted(skill, workdir, files, idle_seconds, address, prefix.strip("/").rsplit("/", 1)[-1], *told)
              for prefix, (skill, workdir, *told) in apps.items()}
    return Host(token, mounts, local_transcriber(), pump, changes=Changes(), wake_key=secrets.token_urlsafe(16))


def _sweep_forever(host: Host) -> None:
    """Closes agents nobody wrote to for a while."""
    while True:
        time.sleep(SWEEP_SECONDS)
        for mount in list(host.mounts.values()):
            mount.chat.sweep()


def _subscribed(host: Host, address: str, prefix: str, mount: Mounted, on: bool) -> None:
    """Tells an app where to call when it has something new and where to write what it has to say, or to forget
    both. The call reaches the subscriber, if the host has one, and the pages that are open."""
    command, name = (mount.app.on_mounted, "onMounted") if on else (mount.app.on_unmounted, "onUnmounted")
    host.note(mount.name, "info", name, "The app came into the host." if on else "The app left the host.")
    if command:
        url = "/".join(part for part in (address, prefix, "api/events/wake") if part)
        hooks = "/".join(part for part in (host.public or address, prefix, "hooks") if part)
        log = str(mount.logs.file) if mount.logs else ""  # where the app says what it has to say (logs.py)
        done = mount.cli.call(fill(command, {**host.told, "url": f"{url}?key={host.wake_key}", "hooks": hooks, "log": log}))
        if done.returncode != 0:
            host.note(mount.name, "error", name, done.stderr.strip() or done.stdout.strip() or "The command failed.")


def _events_forever(host: Host) -> None:
    """The subscriber gets its turn every few seconds, and the apps are brought to what is named now. Now and
    then every app is looked at without being woken, and its pages with it: for what no command raises, like a
    day that has come."""
    for count in range(10**9):
        host.settled()
        if count % (LOOK_SECONDS // IDLE_SECONDS) == 0:
            for mount in list(host.mounts.values()):
                host.wake(mount)
        if host.pump:
            host.pump.idle()
        time.sleep(IDLE_SECONDS)


def _left(host: Host, address: str, files: Path, prefix: str, mount: Mounted) -> None:
    """An app goes: its worker and its agents end, it is told to forget the host, its attached files are removed."""
    host.workers.end(prefix)
    host.orders.forget(prefix)
    _subscribed(host, address, prefix, mount, False)
    mount.chat.close()
    mount.attachments.clear_all()


def _heard(host: Host, mount) -> None:
    """What the app logs in a command the host calls is taken as soon as the command ended (logs.py)."""
    mount.cli.after = lambda: host.heard(mount)


def _remembering(host: Host, mount) -> None:
    """A chat that is kept finds the session of its agent again after a new start (keeping.py)."""
    if host.keeper and host.keeper.keeps(mount.name):
        mount.chat.memory = host.keeper


def _counted(host: Host, mount) -> None:
    """What the answers of an app's agent take is told to whoever listens to this host (spending.py)."""
    if host.spending:
        mount.chat.used = host.spending.of(mount.name)


def _mounting(host: Host, apps, address: str, files: Path, idle_seconds: float) -> Mounting:
    """Who keeps the apps of this host as 'apps' names them: a dict, or a function that gives one."""
    reach = {"HOST_URL": address, "HOST_TOKEN": host.token}
    make = lambda prefix, entry: mounted(entry[0], entry[1], files, idle_seconds, reach, prefix.rsplit("/", 1)[-1], *entry[2:], secrets=host.secrets, closed=host.closed)  # noqa: E731
    joined = lambda prefix, mount: (_heard(host, mount), _remembering(host, mount), _counted(host, mount), _subscribed(host, address, prefix, mount, True), host.workers.start(prefix, mount),  # noqa: E731
                                    lent(mount.app.folder, mount.app.subagents))
    broken = lambda prefix, error: host.note(prefix.rsplit("/", 1)[-1], "error", "mount", f"The app could not be mounted: {error}")  # noqa: E731
    return Mounting(apps if callable(apps) else lambda: apps, make, joined, lambda prefix, mount: _left(host, address, files, prefix, mount), broken)


def _started(host: Host, apps, address: str, files: Path, idle_seconds: float, subscriber, cursors) -> Host:
    """The host with its apps mounted and its helpers running: events to the subscriber, idle agents closed."""
    host = replace(host, workers=Workers(host.mounts, note=lambda *told: host.note(*told)))
    host = replace(host, pump=Pump(subscriber(host), cursors) if subscriber else None)
    host = replace(host, orders=Orders(host.pump.ran if host.pump else lambda *told: None), hooks=Hooks(), relay=Relay(), spending=Spending(host.pump.used) if host.pump else None)
    host = replace(host, mounting=_mounting(host, apps, address, files, idle_seconds))
    host.mounting.settle(host.mounts, strict=True)
    threading.Thread(target=_events_forever, args=(host,), daemon=True).start()
    threading.Thread(target=_sweep_forever, args=(host,), daemon=True).start()
    threading.Thread(target=host.speech.prepare, daemon=True).start()  # the model for dictation, if it is not there yet
    return host


def _ended(host: Host, address: str, files: Path) -> None:
    """Agents and workers end with the host, attached files are removed."""
    for prefix, mount in list(host.mounts.items()):
        _left(host, address, files, prefix, mount)
    Attachments(files).clear_all()


def _announced(title: str, address: str, listen: Listen, key: str, first: str, open_browser: bool) -> None:
    """Says where the host is reached and, while nobody could sign in, the link that makes the first account. Its
    key stands after the #, so no server and no log on the way sees it. first: where that person goes on."""
    reached = [f"https://{name}/" for name in listen.names] or [f"{address}/"]
    if listen.everywhere:
        reached += [f"http://{ip}:{address.rsplit(':', 1)[1]}/  (in the network)" for ip in addresses()]
    begin = f"{reached[0].split(' ')[0]}login?next={quote(first)}#key={key}" if key else ""
    hint = f"Nobody has an account yet. Make the first one here:\n\n  {begin}\n\nThis link works once. At the terminal: users add <name>" if key else "Sign in with an account."
    print("\n".join((title, *reached, hint, "Stop with Ctrl+C.")), flush=True)
    if open_browser:
        webbrowser.open(begin or f"{address}/")


def serve(apps, listen: Listen, title: str, idle_seconds: float = 900, open_browser: bool = False,
          subscriber=None, cursors=None, keeper=None, told: dict | None = None, finder=None, secrets=None, closed=None, first: str = "/") -> int:
    """Serves until Ctrl+C or a kill. apps: as host_of takes them, or a function that gives them: it is asked
    again while the host runs, and the apps follow what it names. listen: where, and the accounts of who may
    sign in. subscriber: a function host -> events.Subscriber; with one, the apps' events are fetched and delivered.
    keeper: a keeping.Keeper; with one, the chats of the apps it names are kept. told: further values for the
    placeholders of lifecycle.onMounted, the same for every app, e.g. {"notes": …} of efex. finder: (words, language,
    user, within) -> [{"kind", "title", "detail", "open"}], what Spotlight finds on every page (GET /spotlight); without one, nothing.
    A page asks twice, for what is found at once and, within, for what every app has to be asked for.
    secrets: (app, name) -> value of a secret an app's contract names, e.g. from a vault; without one, apps keep
    their secrets themselves. closed: (app) -> the folders and files the agents of that app may not read; without
    one, they read what the user may. first: the page whoever makes the first account goes on to."""
    server = Server(listen.checked())
    address = f"http://{listen.local}:{server.port}"  # how the host's own agents and apps reach it
    files = Path(tempfile.mkdtemp(prefix="host-chat-"))
    host = replace(host_of({}, files, idle_seconds, address), public=f"https://{listen.names[0]}" if listen.names else address,
                   keeper=keeper, answers=Answers(), told=dict(told or {}), finder=finder, secrets=secrets, closed=closed)
    host = _started(replace(host, access=server.access(host.token)), apps, address, files, idle_seconds, subscriber, cursors)
    _announced(title, address, listen, server.first, first, open_browser)
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))  # a plain kill ends like Ctrl+C: agents closed, apps told
    try:
        server.run(host)
    except KeyboardInterrupt:
        pass
    finally:
        _ended(host, address, files)
    return 0
