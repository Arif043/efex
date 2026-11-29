"""The HTTP side of a host: static files and the API of every mounted app.
Listens on 127.0.0.1 only. Every API call needs the token of this start and a local Host."""
from __future__ import annotations

import json
import shutil
from dataclasses import asdict
from http.server import BaseHTTPRequestHandler
from itertools import chain
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import agentkit
from agentkit import AgentError

from . import api
from .contract import HostError
from .core import Events, FilePart, Json, Request
from .host import Host, Mounted

TYPES = {".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
         ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp"}
KIT = Path(agentkit.__file__).resolve().parent / "web"  # the chat every app may take in, served below kit/
ERRORS = (HostError, AgentError, ValueError, TypeError, KeyError, AttributeError)  # what a caller did wrong


def event_line(event) -> bytes:
    """One event of an agent as a server-sent event."""
    return f"data: {json.dumps(asdict(event))}\n\n".encode("utf-8")


def static_file(folder: Path, path: str) -> Path | None:
    """The file of a frontend for this path, or None: only inside the folder, only kinds a page needs."""
    file = (folder / (path if path and not path.endswith("/") else f"{path}index.html")).resolve()
    inside = folder.resolve() in file.parents
    return file if inside and file.is_file() and file.suffix in TYPES else None


def content_type(kind: str) -> str:
    """The kind as a header says it: text is UTF-8."""
    text = not kind.startswith(("image/", "application/pdf")) or kind.endswith("xml")
    return f"{kind}; charset=utf-8" if text else kind


class first_bytes:
    """The first bytes of a file, as something to copy from."""
    def __init__(self, source, size: int) -> None:
        self._source, self._left = source, size

    def read(self, wanted: int) -> bytes:
        piece = self._source.read(min(wanted, self._left))
        self._left -= len(piece)
        return piece


class Handler(BaseHTTPRequestHandler):
    """The standard library's server: for one person on one computer, started without installing anything."""
    host: Host  # set by make_handler

    def log_message(self, *args) -> None:  # quiet: paths may contain IDs
        pass

    def send(self, status: int, body: bytes, kind: str) -> None:
        self._head(status, content_type(kind), len(body))
        self.wfile.write(body)

    def _head(self, status: int, kind: str, length: int | None) -> None:
        self.send_response(status)
        named = (("Content-Type", kind), ("Cache-Control", "no-store"), ("X-Content-Type-Options", "nosniff"))
        for name, value in (*named, *((("Content-Length", str(length)),) if length is not None else ())):
            self.send_header(name, value)
        self.end_headers()

    def json(self, data, status: int = 200) -> None:
        self.send(status, json.dumps(data, ensure_ascii=False).encode("utf-8"), "application/json")

    def _request(self, path: str, query: dict) -> Request:
        length = int(self.headers.get("Content-Length") or 0)
        headers = {name.lower(): value for name, value in self.headers.items()}
        return Request(self.command, path, {name: values[0] for name, values in query.items()}, headers, self.rfile, length,
                       lambda: json.loads(self.rfile.read(length) or b"{}"))

    def _reply(self, reply) -> None:
        if isinstance(reply, Json):
            return self.json(reply.data, reply.status)
        if isinstance(reply, FilePart):
            self._head(200, content_type(reply.kind), reply.size)
            with reply.path.open("rb") as source:
                return shutil.copyfileobj(first_bytes(source, reply.size), self.wfile)
        self._stream(reply)

    def _stream(self, reply: Events) -> None:
        """Events as they arrive. An error before the first event still becomes a JSON answer."""
        first = next(reply.events, None)
        self._head(200, "text/event-stream; charset=utf-8", None)
        try:
            for item in chain([first] if first else [], reply.events):
                self.wfile.write(event_line(item))
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            pass
        finally:
            reply.events.close()
        reply.after()

    def _static(self, folder: Path, path: str) -> None:
        file = static_file(folder, path)
        if file is None:
            return self.send(404, b"Not found", "text/plain")
        self.send(200, file.read_bytes(), TYPES[file.suffix])

    def _api(self, mount: Mounted, path: str, query: dict) -> None:
        request = self._request(path, query)
        if self.host.who(request.headers, request.method) is None:
            return self.json({"error": "Not allowed. Open the address the server printed."}, 403)
        try:
            self._reply(api.handle(self.host, mount, request))
        except ERRORS as error:
            self.json({"error": str(error)}, 400)

    def _routed(self) -> None:
        url = urlparse(self.path)
        found = self.host.find(url.path)
        if found is None:
            return self.send(404, b"Not found", "text/plain")
        mount, rest = found
        if rest == "api/events/wake" and self.command == "POST":  # carries nothing, so it needs no key
            return self.json({"woken": self.host.woken(mount, parse_qs(url.query).get("key", [""])[0]) or 0})
        if rest.startswith("api/"):
            return self._api(mount, rest[4:], parse_qs(url.query))
        if self.command == "GET":
            return self._static(KIT if rest.startswith("kit/") else mount.app.static, rest[4:] if rest.startswith("kit/") else rest)
        self.json({"error": "Unknown path"}, 404)

    do_GET = do_POST = _routed


def make_handler(host: Host) -> type:
    """A handler class of its own per server, so no state is shared between servers."""
    return type("BoundHandler", (Handler,), {"host": host})
