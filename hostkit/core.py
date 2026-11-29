"""What a host answers, apart from how it is asked: a request comes in, a reply goes out.

The HTTP side (the standard library's server for a developer, an ASGI server in production) only turns
its own requests into `Request` and these replies into its own answers. So both serve exactly the same."""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import BinaryIO, Callable, Iterator, Mapping

from .contract import HostError

MAX_BODY = 2_000_000


@dataclass
class Request:
    method: str                 # "GET" or "POST"
    path: str                   # below the app's api/, e.g. "customers/c-1a2b3c4d"
    query: dict                 # name -> first value
    headers: Mapping            # names in lower case
    stream: BinaryIO            # the body, read in pieces
    length: int                 # its size in bytes
    read_json: Callable[[], dict] = field(default=dict)

    def json(self) -> dict:
        """The body as a JSON object. Small by rule: files come as a stream, never as JSON."""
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


@dataclass(frozen=True)
class Events:
    """Events of an agent as they arrive. after: called once the last one went out."""
    events: Iterator
    after: Callable[[], None] = lambda: None


NOT_FOUND = Json({"error": "Unknown path"}, 404)
