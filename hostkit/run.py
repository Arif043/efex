"""Puts apps together into one host and serves it until it is stopped."""
from __future__ import annotations

import secrets
import signal
import sys
import tempfile
import threading
import time
import webbrowser
from http.server import ThreadingHTTPServer
from pathlib import Path

from agentkit import Pool

from .attachments import Attachments
from .chat import agent_chat
from .cli import Cli
from .contract import load
from .server import Host, Mounted, make_handler
from .speech import local_transcriber

SWEEP_SECONDS = 60


def mounted(skill: Path, workdir: Path, files: Path, idle_seconds: float = 900, address: dict | None = None) -> Mounted:
    """The app of a skill for one working directory. files: where its chats keep attached files."""
    app = load(skill)
    cli = Cli(app, workdir)
    chat = agent_chat(app, cli, workdir, Pool(idle_seconds), address)
    return Mounted(app, cli, chat, Attachments(files / app.name, app.attached))


def host_of(apps: dict, files: Path, idle_seconds: float = 900, url: str = "") -> Host:
    """apps: prefix -> (skill folder, working directory). The prefix "" puts an app at the root."""
    token = secrets.token_urlsafe(24)
    address = {"HOST_URL": url, "HOST_TOKEN": token} if url else None
    mounts = {prefix.strip("/"): mounted(skill, workdir, files, idle_seconds, address)
              for prefix, (skill, workdir) in apps.items()}
    return Host(token, mounts, local_transcriber())


def _sweep_forever(host: Host) -> None:
    """Closes agents nobody wrote to for a while."""
    while True:
        time.sleep(SWEEP_SECONDS)
        for mount in host.mounts.values():
            mount.chat.sweep()


def serve(apps: dict, port: int, title: str, idle_seconds: float = 900, open_browser: bool = False) -> int:
    """Serves until Ctrl+C or a kill. Agents end with it, attached files are removed."""
    files = Path(tempfile.mkdtemp(prefix="host-chat-"))
    handler = make_handler(None)  # the port is known only once the server stands; the host needs it
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    address = f"http://127.0.0.1:{server.server_address[1]}"
    host = handler.host = host_of(apps, files, idle_seconds, address)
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
        for mount in host.mounts.values():
            mount.chat.close()
            mount.attachments.clear_all()
        Attachments(files).clear_all()
    return 0
