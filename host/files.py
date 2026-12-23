"""Requests that carry a file instead of JSON: a file for the chat, a voice memo, and files handed back
for a preview. The bytes are the body; what belongs to them comes in headers or a JSON body, so a file
name never stands in an address. Files go to disk and back in pieces, whatever their size."""
from __future__ import annotations

from pathlib import Path
from urllib.parse import unquote

from .contract import HostError
from .core import FilePart, Json, Request

MAX_MEMO = 16000 * 2 * 300  # five minutes of sound as speech.py reads it
MAX_PREVIEW = 100_000_000   # a preview is loaded into the page as a whole
TEXT_SHOWN = 64_000
# Only kinds a browser shows without running anything. SVG is left out: it can carry script.
SHOWN = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
         ".pdf": "application/pdf", ".txt": "text/plain", ".md": "text/plain", ".csv": "text/plain",
         ".eml": "text/plain", ".json": "text/plain", ".log": "text/plain"}
# Sound and video play in the page's own player and run nothing. They are never loaded as a whole: the browser asks
# for one range after the other, so their size has no limit here.
PLAYED = {".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav", ".ogg": "audio/ogg", ".mp4": "video/mp4",
          ".webm": "video/webm", ".mov": "video/quicktime"}


def attach(host, mount, request: Request) -> Json:
    chat, name = request.headers.get("x-chat") or "", unquote(request.headers.get("x-name") or "")
    return Json({"name": mount.attachments.save(chat, name, request.stream, request.length)})


def memo(host, mount, request: Request) -> Json:
    """What was spoken becomes text for the message field: the body is sound as speech.py reads it. Nothing of it
    is kept."""
    if request.length > MAX_MEMO:
        raise HostError("Recording too long")
    return Json({"text": host.speech.text(request.stream.read(request.length), request.headers.get("x-language") or "")})


def hand_back(file: Path | None):
    """The file as the browser may show it: its kind by the ending, of a text only the start."""
    if file is None or not file.is_file():
        return Json({"error": "This file is no longer there"}, 404)
    if file.suffix.lower() in PLAYED:
        return FilePart(file, PLAYED[file.suffix.lower()], file.stat().st_size)
    kind = SHOWN.get(file.suffix.lower(), "application/octet-stream")
    size = min(file.stat().st_size, TEXT_SHOWN) if kind == "text/plain" else file.stat().st_size
    if kind == "application/octet-stream" or size > MAX_PREVIEW:
        return Json({"error": "No preview for this file"}, 415)
    return FilePart(file, kind, size)


def attached(host, mount, request: Request):
    """A file of a chat again."""
    body = request.json()
    found = mount.attachments.paths(str(body.get("chat", "")), [str(body.get("name", ""))])
    return hand_back(found[0] if found else None)
