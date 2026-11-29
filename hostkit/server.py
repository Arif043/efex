"""The HTTP side of a host: static files and the API of every mounted app.
Listens on 127.0.0.1 only. Every API call needs the token of this start and a local Host."""
from __future__ import annotations

import hmac
import json
from dataclasses import asdict, dataclass
from http.server import BaseHTTPRequestHandler
from itertools import chain
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import agentkit
from agentkit import AgentChat, AgentError

from . import api
from .attachments import Attachments
from .cli import Cli
from .contract import App, HostError
from .speech import Transcriber

TYPES = {".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
         ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp"}
KIT = Path(agentkit.__file__).resolve().parent / "web"  # the chat every app may take in, served below kit/
MAX_BODY = 2_000_000


@dataclass(frozen=True)
class Mounted:
    """One app as this host runs it: its contract, its command line for one working directory, its chat."""
    app: App
    cli: Cli
    chat: AgentChat
    attachments: Attachments
    name: str = ""      # the name it is mounted under, for its events


@dataclass(frozen=True)
class Host:
    token: str
    mounts: dict        # prefix -> Mounted. "" serves an app at the root, "apps/crm" below it
    speech: Transcriber
    pump: object = None  # events.Pump, if this host has a subscriber

    def wake(self, mount: Mounted) -> int:
        """Looks for new events of the app. Never fails the request that caused the look."""
        try:
            return self.pump.wake(mount) if self.pump else 0
        except (HostError, ValueError, OSError):
            return 0

    def find(self, path: str) -> tuple[Mounted, str] | None:
        """The app the path belongs to and the rest of the path. The longest prefix wins."""
        path = path.lstrip("/")
        for prefix in sorted(self.mounts, key=len, reverse=True):
            if not prefix or path == prefix or path.startswith(prefix + "/"):
                return self.mounts[prefix], path[len(prefix):].lstrip("/")
        return None


class Handler(BaseHTTPRequestHandler):
    host: Host  # set by make_handler

    def log_message(self, *args) -> None:  # quiet: paths may contain IDs
        pass

    def send(self, status: int, body: bytes, kind: str) -> None:
        self.send_response(status)
        text = not kind.startswith("image/") or kind.endswith("xml")
        for name, value in (("Content-Type", f"{kind}; charset=utf-8" if text else kind), ("Content-Length", str(len(body))),
                            ("Cache-Control", "no-store"), ("X-Content-Type-Options", "nosniff")):
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def json(self, data, status: int = 200) -> None:
        self.send(status, json.dumps(data, ensure_ascii=False).encode("utf-8"), "application/json")

    def body(self) -> dict:
        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_BODY:
            raise HostError("Request too large")
        data = json.loads(self.rfile.read(length) or b"{}")
        if not isinstance(data, dict):
            raise HostError("Request must be a JSON object")
        return data

    def stream(self, events) -> None:
        """Events as they arrive. An error before the first event still becomes a JSON answer."""
        first = next(events, None)
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            for item in chain([first] if first else [], events):
                self.wfile.write(f"data: {json.dumps(asdict(item))}\n\n".encode("utf-8"))
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            pass
        finally:
            events.close()

    def _allowed(self) -> bool:
        name = (self.headers.get("Host") or "").rsplit(":", 1)[0]
        token = self.headers.get("X-CRM-Token") or self.headers.get("X-Host-Token") or ""
        return name in ("127.0.0.1", "localhost") and hmac.compare_digest(token, self.host.token)

    def _static(self, folder: Path, path: str) -> None:
        file = (folder / (path if path and not path.endswith("/") else f"{path}index.html")).resolve()
        inside = folder.resolve() in file.parents
        if not inside or not file.is_file() or file.suffix not in TYPES:
            return self.send(404, b"Not found", "text/plain")
        self.send(200, file.read_bytes(), TYPES[file.suffix])

    def _guarded(self, work) -> None:
        if not self._allowed():
            return self.json({"error": "Not allowed. Open the address the server printed."}, 403)
        try:
            work()
        except (HostError, AgentError, ValueError, TypeError, KeyError, AttributeError) as error:
            self.json({"error": str(error)}, 400)

    def _routed(self, on_api) -> None:
        url = urlparse(self.path)
        found = self.host.find(url.path)
        if found is None:
            return self.send(404, b"Not found", "text/plain")
        mount, rest = found
        if rest == "api/events/wake" and self.command == "POST":  # carries nothing, so it needs no key
            return self.json({"woken": self.host.wake(mount)})
        if rest.startswith("api/"):
            return self._guarded(lambda: on_api(mount, rest[4:], parse_qs(url.query)))
        if self.command == "GET" and rest.startswith("kit/"):
            return self._static(KIT, rest[4:])
        if self.command == "GET":
            return self._static(mount.app.static, rest)
        self.json({"error": "Unknown path"}, 404)

    def do_GET(self) -> None:
        self._routed(lambda mount, path, query: api.get(self, mount, path, query))

    def do_POST(self) -> None:
        self._routed(lambda mount, path, query: api.post(self, mount, path))


def make_handler(host: Host) -> type:
    """A handler class of its own per server, so no state is shared between servers."""
    return type("BoundHandler", (Handler,), {"host": host})
