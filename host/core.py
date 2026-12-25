"""What a host answers, apart from how it is asked: a request comes in, a reply goes out.

The HTTP side (asgi.py) only turns its own requests into `Request` and these replies into its own answers."""
from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import BinaryIO, Callable, Iterator, Mapping

from .agents import AgentError

from .contract import HostError

MAX_BODY = 2_000_000
ERRORS = (HostError, AgentError, ValueError, TypeError, KeyError, AttributeError)  # what a caller did wrong


def event_line(event) -> bytes:
    """One event of an agent as a server-sent event."""
    return f"data: {json.dumps(asdict(event))}\n\n".encode("utf-8")


@dataclass
class Request:
    method: str                 # "GET" or "POST"
    path: str                   # below the app's api/, e.g. "customers/c-1a2b3c4d"
    query: dict                 # name -> first value
    headers: Mapping            # names in lower case
    stream: BinaryIO            # the body, read in pieces
    length: int                 # its size in bytes
    read_json: Callable[[], dict] = field(default=dict)
    admin: bool = False         # an administrator asks
    user: str = ""              # the account that asks
    _data: dict | None = field(default=None, repr=False)

    def json(self) -> dict:
        """The body as a JSON object, read once however often it is asked for. Small by rule: files come as a
        stream, never as JSON."""
        if self._data is None:
            self._data = self._read()
        return self._data

    def _read(self) -> dict:
        if self.length > MAX_BODY:
            raise HostError("Request too large")
        data = self.read_json()
        if not isinstance(data, dict):
            raise HostError("Request must be a JSON object")
        return data


@dataclass(frozen=True)
class Json:
    data: object
    status: int = 200


@dataclass(frozen=True)
class FilePart:
    """A file handed back for a preview: its kind, and only its first `size` bytes."""
    path: Path
    kind: str
    size: int

    @property
    def played(self) -> bool:
        """Sound or video: a player asks for it range by range."""
        return self.kind.startswith(("audio/", "video/"))


@dataclass(frozen=True)
class Events:
    """Events of an agent as they arrive. after: called once the last one went out."""
    events: Iterator
    after: Callable[[], None] = lambda: None


NOT_FOUND = Json({"error": "Unknown path"}, 404)
