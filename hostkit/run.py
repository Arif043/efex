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

from agentkit import Pool

from .attachments import Attachments
from .chat import agent_chat
from .cli import Cli
from .contract import load
from .events import Pump
from .host import Host, Mounted
from .listen import Listen, server_for
from .routes import fill
from .speech import local_transcriber
from .workers import Workers

SWEEP_SECONDS = 60
IDLE_SECONDS = 5
LOOK_SECONDS = 300


def mounted(skill: Path, workdir: Path, files: Path, idle_seconds: float = 900, address: dict | None = None,
            name: str = "") -> Mounted:
    """The app of a skill for one working directory. files: where its chats keep attached files."""
    app = load(skill)
    cli = Cli(app, workdir)
    chat = agent_chat(app, cli, workdir, Pool(idle_seconds), address)
    return Mounted(app, cli, chat, Attachments(files / (name or app.name), app.attached), name or app.name)


def host_of(apps: dict, files: Path, idle_seconds: float = 900, url: str = "", pump: Pump | None = None) -> Host:
    """apps: prefix -> (skill folder, working directory). The prefix "" puts an app at the root.
    An app is named after the last part of its prefix."""
    token = secrets.token_urlsafe(24)
    address = {"HOST_URL": url, "HOST_TOKEN": token} if url else None
    mounts = {prefix.strip("/"): mounted(skill, workdir, files, idle_seconds, address, prefix.strip("/").rsplit("/", 1)[-1])
              for prefix, (skill, workdir) in apps.items()}
    return Host(token, mounts, local_transcriber(), pump, wake_key=secrets.token_urlsafe(16))


def _sweep_forever(host: Host) -> None:
    """Closes agents nobody wrote to for a while."""
    while True:
        time.sleep(SWEEP_SECONDS)
        for mount in host.mounts.values():
            mount.chat.sweep()


def _subscribed(host: Host, address: str, on: bool) -> None:
    """Tells every app where to call when it has something new, or to forget it."""
    for prefix, mount in host.mounts.items():
        command = mount.app.events_subscribe if on else mount.app.events_unsubscribe
        if command:
            url = "/".join(part for part in (address, prefix, "api/events/wake") if part)
            mount.cli.call(fill(command, {"url": f"{url}?key={host.wake_key}"}))


def _events_forever(host: Host) -> None:
    """The subscriber gets its turn every few seconds. Now and then every app is asked without being
    woken: for events that no command raises, like a day that has come."""
    for count in range(10**9):
        if count % (LOOK_SECONDS // IDLE_SECONDS) == 0:
            for mount in host.mounts.values():
                host.wake(mount)
        host.pump.idle()
        time.sleep(IDLE_SECONDS)


def _started(host: Host, address: str, subscriber, cursors) -> Host:
    """The host with its helpers running: events to the subscriber, idle agents closed."""
    if subscriber:
        host = replace(host, pump=Pump(subscriber(host), cursors))
        _subscribed(host, address, True)
        threading.Thread(target=_events_forever, args=(host,), daemon=True).start()
    threading.Thread(target=_sweep_forever, args=(host,), daemon=True).start()
    return replace(host, workers=Workers(host.mounts).started())


def _ended(host: Host, address: str, files: Path) -> None:
    """Agents and workers end with the host, attached files are removed."""
    if host.workers:
        host.workers.stop()
    if host.pump:
        _subscribed(host, address, False)
    for mount in host.mounts.values():
        mount.chat.close()
        mount.attachments.clear_all()
    Attachments(files).clear_all()


def _announced(title: str, address: str, host: Host, listen: Listen, open_browser: bool) -> None:
    """Says where the host is reached. The key of a start goes only to who started it."""
    url = f"{address}/" if listen.accounts else f"{address}/#token={host.token}"
    reached = [f"https://{name}/" for name in listen.names] or [url]
    hint = "Sign in with an account." if listen.accounts else ""
    print("\n".join(part for part in (title, *reached, hint, "Stop with Ctrl+C.") if part), flush=True)
    if open_browser:
        webbrowser.open(url)


def serve(apps: dict, port: int, title: str, idle_seconds: float = 900, open_browser: bool = False,
          subscriber=None, cursors=None, listen: Listen | None = None) -> int:
    """Serves until Ctrl+C or a kill. subscriber: a function host -> events.Subscriber; with one, the
    apps' events are fetched and delivered. listen: where and for whom; without, this computer only."""
    listen = (listen or Listen(port)).checked()
    server = server_for(listen)
    address = f"http://{listen.bind}:{server.port}"  # how the host's own agents and apps reach it
    files = Path(tempfile.mkdtemp(prefix="host-chat-"))
    host = host_of(apps, files, idle_seconds, address)
    host = _started(replace(host, access=server.access(host.token)), address, subscriber, cursors)
    _announced(title, address, host, listen, open_browser)
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))  # a plain kill ends like Ctrl+C: agents closed, apps told
    try:
        server.run(host)
    except KeyboardInterrupt:
        pass
    finally:
        _ended(host, address, files)
    return 0
