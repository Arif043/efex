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
from http.server import ThreadingHTTPServer
from pathlib import Path

from agentkit import Pool

from .attachments import Attachments
from .chat import agent_chat
from .cli import Cli
from .contract import load
from .events import Pump
from .routes import fill
from .server import Host, Mounted, make_handler
from .speech import local_transcriber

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
    return Host(token, mounts, local_transcriber(), pump)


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
            mount.cli.call(fill(command, {"url": url}))


def _events_forever(host: Host) -> None:
    """The subscriber gets its turn every few seconds. Now and then every app is asked without being
    woken: for events that no command raises, like a day that has come."""
    for count in range(10**9):
        if count % (LOOK_SECONDS // IDLE_SECONDS) == 0:
            for mount in host.mounts.values():
                host.wake(mount)
        host.pump.idle()
        time.sleep(IDLE_SECONDS)


def serve(apps: dict, port: int, title: str, idle_seconds: float = 900, open_browser: bool = False,
          subscriber=None, cursors=None) -> int:
    """Serves until Ctrl+C or a kill. Agents end with it, attached files are removed.
    subscriber: a function host -> events.Subscriber. With one, the apps' events are fetched and delivered."""
    files = Path(tempfile.mkdtemp(prefix="host-chat-"))
    handler = make_handler(None)  # the port is known only once the server stands; the host needs it
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    address = f"http://127.0.0.1:{server.server_address[1]}"
    host = host_of(apps, files, idle_seconds, address)
    if subscriber:
        host = replace(host, pump=Pump(subscriber(host), cursors))
        _subscribed(host, address, True)
        threading.Thread(target=_events_forever, args=(host,), daemon=True).start()
    handler.host = host
    threading.Thread(target=_sweep_forever, args=(host,), daemon=True).start()
    url = f"{address}/#token={host.token}"
    print(f"{title}\n{url}\nStop with Ctrl+C.", flush=True)
    if open_browser:
        webbrowser.open(url)
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))  # a plain kill also ends the agents
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        if subscriber:
            _subscribed(host, address, False)
        for mount in host.mounts.values():
            mount.chat.close()
            mount.attachments.clear_all()
        Attachments(files).clear_all()
    return 0
