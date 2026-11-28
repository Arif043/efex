"""Requests that carry a file instead of JSON: a file for the chat, a voice memo, and files handed back
for a preview. The bytes are the body; what belongs to them comes in headers or a JSON body, so a file
name never stands in an address. Files go to disk and back in pieces, whatever their size."""
from __future__ import annotations

import shutil
from pathlib import Path
from urllib.parse import unquote

from .contract import HostError

MAX_MEMO = 200_000_000
MAX_PREVIEW = 100_000_000   # a preview is loaded into the page as a whole
TEXT_SHOWN = 64_000
# Only kinds a browser shows without running anything. SVG is left out: it can carry script.
SHOWN = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
         ".pdf": "application/pdf", ".txt": "text/plain", ".md": "text/plain", ".csv": "text/plain",
         ".eml": "text/plain", ".json": "text/plain", ".log": "text/plain"}


def attach(handler, mount) -> None:
    chat, name = handler.headers.get("X-Chat") or "", unquote(handler.headers.get("X-Name") or "")
    length = int(handler.headers.get("Content-Length") or 0)
    handler.json({"name": mount.attachments.save(chat, name, handler.rfile, length)})


def memo(handler, mount) -> None:
    """A recording becomes text for the message field. Nothing of it is kept."""
    length = int(handler.headers.get("Content-Length") or 0)
    if length > MAX_MEMO:
        raise HostError("Recording too long")
    handler.json({"text": handler.host.speech.text(handler.rfile.read(length), handler.headers.get("X-Language") or "")})


class _First:
    """The first bytes of a file, as something to copy from."""
    def __init__(self, source, size: int) -> None:
        self._source, self._left = source, size

    def read(self, wanted: int) -> bytes:
        piece = self._source.read(min(wanted, self._left))
        self._left -= len(piece)
        return piece


def hand_back(handler, file: Path | None) -> None:
    """The file as the browser may show it: its kind by the ending, of a text only the start."""
    if file is None or not file.is_file():
        return handler.json({"error": "This file is no longer there"}, 404)
    kind = SHOWN.get(file.suffix.lower(), "application/octet-stream")
    size = min(file.stat().st_size, TEXT_SHOWN) if kind == "text/plain" else file.stat().st_size
    if kind == "application/octet-stream" or size > MAX_PREVIEW:
        return handler.json({"error": "No preview for this file"}, 415)
    handler.send_response(200)
    for name, value in (("Content-Type", kind), ("Content-Length", str(size)), ("Cache-Control", "no-store"),
                        ("X-Content-Type-Options", "nosniff")):
        handler.send_header(name, value)
    handler.end_headers()
    with file.open("rb") as source:
        shutil.copyfileobj(_First(source, size), handler.wfile)


def attached(handler, mount) -> None:
    """A file of a chat again."""
    body = handler.body()
    found = mount.attachments.paths(str(body.get("chat", "")), [str(body.get("name", ""))])
    hand_back(handler, found[0] if found else None)
